// Cloud controllers: run on every reading the box sends (about once a minute) and return the heater duty and fan
// levels it should use. The firmware applies them while they are fresh (< 3 min) and keeps its own safety: the
// temperature cap (inside average <= t_cap, no sensor above 30 °C), the fan minimums, and its local controller as a fallback when the cloud is quiet.
// New algorithms go here: no firmware build, live within a minute of deploying. Pick one with session params `algo`.
//
//   algo 0  local: the firmware's own loops (no command sent)
//   algo 1  pi:    the firmware's loops, run in the cloud (baseline, proves the path)
//   algo 2  even:  heater PI holds the average RH; fan 2 hill-climbs on the RH spread between the sensors
//   algo 3  steady: like `even`, but the heater duty is smoothed (slow changes, long steady heat: the evenest state seen)
//   algo 4  cascade: PI on the average RH sets a TEMPERATURE target (ct); the box holds the inside average on it with
//           an on/off thermostat (ON below ct, OFF at ct + hy, checked every 5 s). Owner's proven way: tight temperature.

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
  const hot = (tAvg(r) != null && tAvg(r) > plan.t_cap) || (tMax(r) != null && tMax(r) > T_ABS);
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

// Outer loop of the cascade: RH error -> temperature target. Starts from the current average (bumpless), moves at
// most trate °C per minute, stays between the room temperature and t_cap - hy (so the average never passes t_cap).
function cascade(st, r, plan, p, dt) {
  const h = rhAvg(r), t = tAvg(r), target = r.h_target ?? plan.h_target;
  const hi = plan.t_cap - (p.hy ?? 0.1) - 0.05, lo = Math.min(hi, r.t_out ?? 10);
  if (st.tsp == null) st.tsp = clamp(t ?? lo, lo, hi);
  if (h == null) return st.tsp;
  const e = h - target;                                   // > 0: too humid -> warmer
  if (st.ti == null) st.ti = st.tsp - p.kt * e;            // bumpless start
  const want = p.kt * e + st.ti;
  const next = clamp(want, lo, hi);
  // integrate only while not pushing further into a limit (conditional anti-windup)
  if (!((want > hi && e > 0) || (want < lo && e < 0))) st.ti += (p.kt * e * dt) / p.tit;
  const maxStep = p.trate * dt / 60;
  st.tsp = clamp(st.tsp + clamp(next - st.tsp, -maxStep, maxStep), lo, hi);
  if (!st.histAt || r.ts - st.histAt >= 600) {
    st.histAt = r.ts;
    st.history = [...(st.history || []).slice(-23), { ts: r.ts, tsp: Math.round(st.tsp * 100) / 100,
      t: t == null ? null : Math.round(t * 100) / 100, h: Math.round(h * 10) / 10, spread: rhSpread(r) }];
  }
  return st.tsp;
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
  4: { name: 'cascade', step(st, r, plan, p, dt) {
    const t = cascade(st, r, plan, p, dt);
    // u is only the fallback hand-back for the box's own PI if the cloud goes quiet
    return { u: r.duty ?? 0, t, f1: plan.fan1_min, f2: plan.fan2_min };
  } },
};

// One control step. `state` is what the previous step returned (or null). Returns { cmd, state } or null (algo 0).
export function controlStep(state, r, plan) {
  const p = plan?.params || {};
  const algo = Math.round(p.algo ?? 0);
  if (!plan || plan.mode !== 'rh' || !plan.drying || !ALGOS[algo]) return null;
  let st = state && state.algo === algo && state.session_id === plan.session_id ? state : { algo, session_id: plan.session_id };
  if (st.ts != null && r.ts - st.ts > 600) st = { algo, session_id: plan.session_id, f2: st.f2 };   // long gap: start over
  const dt = st.ts != null ? clamp(r.ts - st.ts, 10, 180) : 60;
  const out = ALGOS[algo].step(st, r, plan, p, dt);
  st.ts = r.ts;
  const cmd = {
    u: Math.round(clamp(out.u, 0, plan.heat_max) * 10) / 10,
    f1: Math.round(clamp(out.f1, plan.fan1_min, 100)),
    f2: Math.round(clamp(out.f2, plan.fan2_min, 100)),
  };
  if (out.t != null && Number.isFinite(out.t)) cmd.t = Math.round(clamp(out.t, 5, plan.t_cap) * 100) / 100;
  st.cmd = cmd;
  return { cmd, state: st };
}
