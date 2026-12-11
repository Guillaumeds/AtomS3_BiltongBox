// Cloud controllers: run on every reading the box sends (about once a minute) and return the heater duty and fan
// levels it should use. The firmware applies them while they are fresh (< 3 min) and keeps its own safety: the
// temperature cap (inside average <= t_cap, no sensor above 30 °C), the fan minimums, and its local controller as a fallback when the cloud is quiet.
// New algorithms go here: no firmware build, live within a minute of deploying. Pick one with session params `algo`.
//
//   algo 0  local: the firmware's own loops (no command sent)
//   algo 1  pi:    the firmware's loops, run in the cloud (baseline, proves the path)
//   algo 2  even:  heater PI holds the average RH; fan 2 hill-climbs on the RH spread between the sensors
//   algo 3  steady: like `even`, but the heater duty is smoothed (slow changes, long steady heat: the evenest state seen)
//   algo 4  cascade: the cloud works out a TEMPERATURE target (ct) from physics (inside water content -> temperature
//           for the target RH) plus a learned trim; the box holds the inside average on it with an on/off thermostat
//           (ON below ct, OFF at ct + hy, every 5 s). Fan 2 is the second lever when the target is pinned at the cap.

import { absHum } from './model.js';

const INSIDE = ['front', 'mid', 'back'];
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

export function rhSpread(r) {
  const h = INSIDE.map((k) => r[`h_${k}`]).filter((v) => v != null && Number.isFinite(v));
  return h.length >= 2 ? Math.max(...h) - Math.min(...h) : null;
}
function rhAvg(r) {
  const h = INSIDE.map((k) => r[`h_${k}`]).filter((v) => v != null && Number.isFinite(v));
  return h.length ? h.reduce((a, b) => a + b, 0) / h.length : null;
}
function tAvg(r) {
  const t = INSIDE.map((k) => r[`t_${k}`]).filter((v) => v != null && Number.isFinite(v));
  return t.length ? t.reduce((a, b) => a + b, 0) / t.length : null;
}
export const T_ABS = 30;   // owner's absolute limit for any single sensor; t_cap applies to the inside average
function tMax(r) {
  const t = INSIDE.map((k) => r[`t_${k}`]).filter((v) => v != null && Number.isFinite(v));
  return t.length ? Math.max(...t) : null;
}

// PI on the average RH -> heater %. Back-calculation anti-windup, like the firmware.
function pi(st, r, plan, p, dt) {
  const h = rhAvg(r), target = r.h_target ?? plan.h_target, hmax = plan.heat_max;
  if (h == null) return { u: 0, e: null };
  const e = h - target;
  const v = p.kc * e + (st.i ?? 0);
  let u = clamp(v, 0, hmax);
  const hot = (tAvg(r) != null && tAvg(r) > plan.t_cap) || (tMax(r) != null && tMax(r) > (plan.params?.tabs ?? T_ABS));
  if (hot) u = 0;
  st.i = clamp((st.i ?? 0) + (p.kc * e * dt) / p.ti + ((u - v) * dt) / p.ti, -hmax, 2 * hmax);
  return { u, e, hot };
}

// A door opening (or meat being handled) shows as a jump on the inside sensors: skip those minutes.
function disturbed(st, r) {
  const h = INSIDE.map((k) => r[`h_${k}`]);
  const prev = st.prevH || h;
  st.prevH = h;
  const jump = h.some((v, i) => v != null && prev[i] != null && Math.abs(v - prev[i]) > 3);
  if (jump) st.quietUntil = r.ts + 15 * 60;
  return r.ts < (st.quietUntil ?? 0);
}

// Hill-climb on the RH spread: hold fan 2 for a window, compare the window's mean spread with the last one, keep
// going the same way if it got better, turn round if it got worse. Simple extremum seeking at window pace.
function climbFan2(st, r, plan, p) {
  const f2min = plan.fan2_min;
  st.f2 = clamp(st.f2 ?? r.f2_set ?? r.fan2 ?? f2min, f2min, 100);
  st.dir = st.dir ?? -1;
  st.winStart = st.winStart ?? r.ts;
  const sp = rhSpread(r);
  if (sp != null && !disturbed(st, r)) { st.sum = (st.sum ?? 0) + sp; st.n = (st.n ?? 0) + 1; }
  if (r.ts - st.winStart >= p.win * 60) {
    if ((st.n ?? 0) >= p.win / 3) {   // enough clean minutes to judge
      const mean = st.sum / st.n;
      if (st.last != null && mean > st.last + 0.3) st.dir = -st.dir;   // worse: turn round (0.3 % dead band)
      st.last = mean;
      const next = clamp(st.f2 + st.dir * p.step2, f2min, 100);
      if (next === st.f2) st.dir = -st.dir;   // at a limit: come back next time
      st.f2 = next;
      st.history = [...(st.history || []).slice(-23), { ts: r.ts, spread: Math.round(mean * 10) / 10, f2: st.f2 }];
    }
    st.winStart = r.ts; st.sum = 0; st.n = 0;
  }
  return st.f2;
}

// Temperature at which air holding `ah` g/m³ of water has relative humidity `rh` % (inverse of absHum, by bisection).
export function tempForRh(ah, rh) {
  if (ah == null || rh == null || rh <= 0) return null;
  let lo = -10, hi = 60;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (absHum(m, rh) > ah) hi = m; else lo = m; }
  return (lo + hi) / 2;
}
const ahIn = (r) => {
  const a = INSIDE.map((k) => absHum(r[`t_${k}`], r[`h_${k}`])).filter((v) => v != null && Number.isFinite(v));
  return a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
};

// The brain of the cascade: which inside temperature gives the target RH?
//  1. Physics (feedforward): the water in the inside air (from the sensors: the room's water plus what the meat gives
//     off, already net of the fans' air exchange) sets the temperature where the air sits at the target RH. When the room
//     gets damper, the meat wetter or the fans change, this moves at once, before the RH error builds up.
//  2. Trim (feedback): what physics misses (sensor offsets, the average of three RHs is not the RH of the average
//     temperature, the box warming the water up as the meat dries faster) is learned slowly by integrating the RH error.
//     It is kept in the state, so it carries over; the checks write it into the diary as the box's learned offset.
//  3. Limits: never below the room (the heater can't cool), never above t_cap - hy - 0.05 (the average stays under the
//     cap), moving at most trate °C per minute (no jumps, steady heat).
//  4. Fans: chosen by the fan learner below (the fan combination decides the evenness). When the target is pinned at
//     the cap and the box is still too humid, the learner may not pick a combination with less air.
function cascade(st, r, plan, p, dt) {
  const h = rhAvg(r), t = tAvg(r), target = r.h_target ?? plan.h_target, ah = ahIn(r);
  // ceiling: the average under t_cap, and the hottest sensor kept near tsoft (below the 30 °C cut): the target is
  // lowered by however far the hottest sensor is above tsoft (bottom layer over the heated floor runs hottest)
  const tm = tMax(r);
  let hi = plan.t_cap - (p.hy ?? 0.1) - 0.05;
  if (t != null && tm != null) hi = Math.min(hi, t + ((p.tsoft ?? 28) - tm));
  // a missing inside sensor (e.g. the bottom one over the heated floor) leaves the hottest layer unwatched: the
  // average of the rest runs about 2 °C cooler than all three, so aim 2 °C lower until it reports again
  if (['t_front', 't_mid', 't_back'].some((k) => r[k] == null)) hi -= 2;
  const lo = Math.min(hi, r.t_out ?? 10);
  hi = Math.max(hi, lo);
  // start from where the box is (bumpless). Not from a reading without inside sensors (the first one after a stall
  // can have none): that started the target at 10 °C on 11 Dec and kept the heater off until it climbed back.
  if (st.tsp == null) {
    if (t == null) return null;
    st.tsp = clamp(t, lo, hi);
  }
  st.trim = st.trim ?? 0;
  st.f2 = clamp(st.f2 ?? plan.fan2_min, plan.fan2_min, 100);
  if (h == null || ah == null) return st.tsp;
  const e = h - target;                                   // > 0: too humid -> warmer
  const tff = tempForRh(ah, target);
  const want = tff + st.trim + p.kt * e;
  const pinnedHi = want > hi, pinnedLo = want < lo;
  st.quiet = disturbed(st, r);
  st.pinnedHumid = st.tsp >= hi - 0.05 && e > 2;
  if (!((pinnedHi && e > 0) || (pinnedLo && e < 0)) && !st.quiet)
    st.trim = clamp(st.trim + (p.kt * e * dt) / p.tit, -5, 5);
  const maxStep = p.trate * dt / 60;
  st.tsp = clamp(st.tsp + clamp(clamp(want, lo, hi) - st.tsp, -maxStep, maxStep), lo, hi);
  if (!st.histAt || r.ts - st.histAt >= 600) {
    st.histAt = r.ts;
    const r2 = (x, n = 100) => (x == null ? null : Math.round(x * n) / n);
    st.history = [...(st.history || []).slice(-23), { ts: r.ts, tsp: r2(st.tsp), tff: r2(tff), trim: r2(st.trim),
      t: r2(t), h: r2(h, 10), ah: r2(ah), ah_out: r2(absHum(r.t_out, r.h_out)), f1: st.arm?.f1, f2: st.arm?.f2, spread: r2(rhSpread(r), 10) }];
  }
  return st.tsp;
}

// ---- Fan learner (algo 4): long-term memory, carried from batch to batch --------------------------------------
// The data of run 1 says the RH spread is the front-back temperature difference (2.5 %RH per °C, R² 0.92), and that
// difference is set mostly by the fan combination, not by the heater. So the learner tries fan combinations ("arms"),
// holds each for `dwell` minutes, scores the last part (after settling, door minutes excluded) by the mean RH spread,
// and keeps a running average per arm in the brain (D1, ctl_state id 2). Choice: Thompson sampling: draw a plausible
// spread for each arm from its average and uncertainty, pick the lowest. Arms with little evidence get tried, proven
// ones get used; old evidence slowly fades (`fade`), because the meat changes as it dries.
export const ARMS_F1 = [60, 80, 100], ARMS_F2 = [40, 55, 70, 85, 100];
const SIGMA = 4;   // spread of one scored window around its arm's mean, %RH (run 1: 2.6-15 for the same arm)
// Seed: run 1 (5-7 Dec), 40-min steady windows, nearest arm. Counted at half weight, so new data soon dominates.
export const SEED = { '100/40': [5, 74.2], '100/100': [13, 160.0], '100/70': [13, 83.6], '100/85': [4, 47.6], '100/55': [2, 29.1], '60/85': [4, 47.3] };
const PRIOR = { mean: 10, n: 0.5 };
function newBrain() {
  const arms = {};
  for (const [k, [n, sum]] of Object.entries(SEED)) arms[k] = { n: n / 2, sum: sum / 2 };
  return { v: 1, arms, samples: [] };
}
const armMean = (a) => ((a?.sum ?? 0) + PRIOR.mean * PRIOR.n) / ((a?.n ?? 0) + PRIOR.n);
function gauss(rnd) { let u = 0, v = 0; while (u === 0) u = rnd(); v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
export function pickArm(brain, plan, rnd = Math.random, minAir = 0) {
  let best = null;
  for (const f1 of ARMS_F1) for (const f2 of ARMS_F2) {
    if (f1 < plan.fan1_min || f2 < plan.fan2_min || f1 * 3 + f2 < minAir) continue;
    const a = brain.arms[`${f1}/${f2}`], n = (a?.n ?? 0) + PRIOR.n;
    const draw = armMean(a) + (SIGMA / Math.sqrt(n)) * gauss(rnd);
    if (!best || draw < best.draw) best = { f1, f2, draw };
  }
  return best || { f1: Math.max(plan.fan1_min, 100), f2: Math.max(plan.fan2_min, 70) };
}
function learnFans(st, r, plan, p, brain, pinnedHumid) {
  const dwell = p.dwell * 60, settle = Math.min(dwell / 2, 20 * 60);
  if (!st.arm || r.ts - st.arm.since >= dwell) {
    if (st.arm && st.arm.n >= (dwell - settle) / 120) {       // enough clean minutes: score it
      const score = st.arm.sum / st.arm.n, key = `${st.arm.f1}/${st.arm.f2}`;
      for (const a of Object.values(brain.arms)) { a.n *= p.fade; a.sum *= p.fade; }
      const a = brain.arms[key] || (brain.arms[key] = { n: 0, sum: 0 });
      a.n += 1; a.sum += score;
      brain.samples = [...brain.samples.slice(-499), { ts: r.ts, session: plan.session_id, f1: st.arm.f1, f2: st.arm.f2,
        spread: Math.round(score * 10) / 10, t_out: r.t_out, h_out: r.h_out, duty: st.arm.duty / st.arm.n, h_err: st.arm.err / st.arm.n }];
    }
    const minAir = pinnedHumid && st.arm ? st.arm.f1 * 3 + st.arm.f2 : 0;   // pinned at the cap and humid: no less air
    const c = pickArm(brain, plan, Math.random, minAir);
    st.arm = { f1: c.f1, f2: c.f2, since: r.ts, n: 0, sum: 0, duty: 0, err: 0 };
  }
  const sp = rhSpread(r);
  if (r.ts - st.arm.since >= settle && sp != null && !st.quiet) {
    st.arm.n++; st.arm.sum += sp; st.arm.duty += r.duty ?? 0; st.arm.err += (rhAvg(r) ?? 0) - (r.h_target ?? plan.h_target);
  }
  return st.arm;
}

export const ALGOS = {
  1: { name: 'pi', step(st, r, plan, p, dt) {
    const { u, e, hot } = pi(st, r, plan, p, dt);
    // fan 2 by heater headroom, every l2 minutes (same rules as the firmware)
    st.f2 = clamp(st.f2 ?? r.f2_set ?? plan.fan2_min, plan.fan2_min, 100);
    st.acc = (st.acc ?? 0) + u; st.n = (st.n ?? 0) + 1; st.l2at = st.l2at ?? r.ts;
    if (r.ts - st.l2at >= p.l2 * 60) {
      const avg = st.acc / st.n;
      if (hot) st.f2 += p.step;
      else if (e != null && e < -3 && avg < 5) st.f2 -= p.step;
      else if (avg > p.hi * plan.heat_max) st.f2 -= p.step;
      else if (avg < p.lo * plan.heat_max && e != null && Math.abs(e) < 3) st.f2 += p.step;
      st.f2 = clamp(st.f2, plan.fan2_min, 100); st.acc = 0; st.n = 0; st.l2at = r.ts;
    }
    return { u, f1: plan.fan1_min, f2: st.f2 };
  } },
  2: { name: 'even', step(st, r, plan, p, dt) {
    const { u } = pi(st, r, plan, p, dt);
    return { u, f1: plan.fan1_min, f2: climbFan2(st, r, plan, p) };
  } },
  3: { name: 'steady', step(st, r, plan, p, dt) {
    const { u, hot } = pi(st, r, plan, p, dt);
    // first-order smoothing of the duty: time constant p.tau minutes; the cap still cuts at once
    const a = 1 - Math.exp(-dt / (p.tau * 60));
    st.us = hot ? 0 : (st.us ?? u) + a * (u - (st.us ?? u));
    return { u: st.us, f1: plan.fan1_min, f2: climbFan2(st, r, plan, p) };
  } },
  4: { name: 'cascade', step(st, r, plan, p, dt, brain) {
    const t = cascade(st, r, plan, p, dt);
    const arm = learnFans(st, r, plan, p, brain, st.pinnedHumid);
    // f1x / f2x > 0: experiment override (Claude's hourly experiments); the learner keeps scoring what really ran
    const f1 = p.f1x > 0 ? p.f1x : arm.f1, f2 = p.f2x > 0 ? p.f2x : arm.f2;
    if (p.f1x > 0 || p.f2x > 0) { st.arm.f1 = f1; st.arm.f2 = f2; }
    if (p.inner === 1) {
      // inner loop in the cloud instead of the box's thermostat: PI on the inside average temperature -> heater %,
      // spread by the box in short time-proportioning periods (per/sw), i.e. near-continuous moderate heat
      // instead of full-power bursts (bursts let the heated floor overshoot and stratify the box).
      const ta = tAvg(r);
      if (ta == null) return { u: 0, f1, f2 };
      const e = t - ta, hmax = plan.heat_max;
      // feedforward on the room (kff % per °C of lift over the room): the heat the box needs follows target - room,
      // so a warming room lowers the duty at once instead of waiting for the integral (which lags a ramp and let
      // the average creep over the cap on the morning of 8 Dec). The integral then only holds the residual.
      const kff = p.kff ?? 0;
      const ffOf = (k) => (k > 0 && r.t_out != null ? k * (t - r.t_out) : 0);
      const ff = ffOf(kff);
      if ((st.kff ?? 0) !== kff) st.ui = (st.ui ?? r.duty ?? 0) + ffOf(st.kff ?? 0) - ff;   // bumpless when kff changes
      st.kff = kff;
      const ui0 = st.ui ?? (r.duty ?? 0) - ff;
      const v = p.kpu * e + ui0 + ff;
      const u = clamp(v, 0, hmax);
      st.ui = clamp(ui0 + (p.kpu * e * dt) / p.tiu + ((u - v) * dt) / p.tiu, -hmax, hmax);
      return { u, f1, f2 };   // no t: the box uses the duty path
    }
    // u is only the fallback hand-back for the box's own PI if the cloud goes quiet
    return { u: r.duty ?? 0, t, f1, f2 };
  } },
};

// One control step. `state` is what the previous step returned (or null). Returns { cmd, state } or null (algo 0).
export function controlStep(state, r, plan, brainIn = null) {
  const p = plan?.params || {};
  const algo = Math.round(p.algo ?? 0);
  if (!plan || plan.mode !== 'rh' || !plan.drying || !ALGOS[algo]) return null;
  let st = state && state.algo === algo && state.session_id === plan.session_id ? state : { algo, session_id: plan.session_id };
  if (st.ts != null && r.ts - st.ts > 600) st = { algo, session_id: plan.session_id, f2: st.f2 };   // long gap: start over
  const dt = st.ts != null ? clamp(r.ts - st.ts, 10, 180) : 60;
  const brain = brainIn && brainIn.v === 1 ? brainIn : newBrain();
  const out = ALGOS[algo].step(st, r, plan, p, dt, brain);
  st.ts = r.ts;
  const cmd = {
    u: Math.round(clamp(out.u, 0, plan.heat_max) * 10) / 10,
    f1: Math.round(clamp(out.f1, plan.fan1_min, 100)),
    f2: Math.round(clamp(out.f2, plan.fan2_min, 100)),
  };
  // heat_max at its floor (10 %) means 'heater off' (e.g. before a firmware publish): no thermostat target then, so the
  // box's duty path (clamped to heat_max, below the 15 s minimum piece) keeps the heater off
  if (out.t != null && Number.isFinite(out.t) && plan.heat_max > 10) cmd.t = Math.round(clamp(out.t, 5, plan.t_cap) * 100) / 100;
  st.cmd = cmd;
  st.brainView = Object.fromEntries(Object.entries(brain.arms).map(([k, a]) => [k, { n: Math.round(a.n * 10) / 10, mean: Math.round(armMean(a) * 10) / 10 }]));
  return { cmd, state: st, brain };
}
