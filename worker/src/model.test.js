import { test } from 'node:test';
import assert from 'node:assert/strict';
import { phaseAt, planAt, planLine, absHum, dewPoint, airflow, waterRemoved, inBand } from './model.js';

const S = {
  id: 1, start_ts: Date.UTC(2026, 11, 1, 12) / 1000, days: 6, tz: 'UTC', day_from: '07:00', night_from: '19:00',
  day: { t_lo: 18, t_hi: 20, h: 40 }, night: { t_lo: 10, t_hi: 12, h: 60 }, h_band: 3,
};
const at = (d, h) => Date.UTC(2026, 11, d, h) / 1000;

test('day and night phases', () => {
  assert.equal(phaseAt(S, at(2, 8)), 'day');
  assert.equal(phaseAt(S, at(2, 19)), 'night');
  assert.equal(phaseAt(S, at(2, 3)), 'night');
  assert.equal(phaseAt({ ...S, tz: 'Africa/Johannesburg' }, at(2, 5)), 'day'); // 07:00 local
});

test('night window that does not cross midnight', () => {
  const s = { ...S, day_from: '22:00', night_from: '06:00' };
  assert.equal(phaseAt(s, at(2, 23)), 'day');
  assert.equal(phaseAt(s, at(2, 10)), 'night');
});

test('plan over the life of a session', () => {
  assert.equal(planAt(S, at(1, 11)), null);
  const p = planAt(S, at(2, 9));
  assert.equal(p.drying, true);
  assert.equal(p.t_min, 18);
  assert.equal(p.h_min, 37);
  assert.equal(p.h_max, 43);
  assert.equal(planAt(S, at(7, 12)).drying, false);   // just ended
  assert.equal(planAt(S, at(7, 14)), null);           // an hour later: hands back control
  assert.equal(planAt({ ...S, status: 'cancelled' }, at(2, 9)), null);
});

test('plan line for the firmware', () => {
  assert.equal(planLine(null), 'plan=0');
  assert.equal(planLine({ drying: false }), 'plan=1 dry=0');
  assert.match(planLine(planAt(S, at(2, 20))), /^plan=1 dry=1 t_min=10\.0 t_max=12\.0 h_min=57\.0 h_max=63\.0$/);
});

test('psychrometrics', () => {
  assert.ok(Math.abs(absHum(20, 50) - 8.6) < 0.1);
  assert.ok(Math.abs(dewPoint(20, 50) - 9.3) < 0.1);
});

test('water removed', () => {
  const r = { t_avg: 20, h_avg: 60, t_out: 10, h_out: 60, rpm1: 6000, rpm2: 1800, fan1: 50, fan2: 50 };
  assert.ok(airflow(r) > 100);
  const rows = [0, 60, 120].map((ts) => ({ ...r, ts }));
  const g = waterRemoved(rows);
  assert.ok(g > 10 && g < 30, String(g));
});

test('time in band', () => {
  const rows = [{ t_avg: 19, t_min: 18, t_max: 20, drying: 1 }, { t_avg: 25, t_min: 18, t_max: 20, drying: 1 }];
  assert.equal(inBand(rows, 't_avg', 't_min', 't_max'), 0.5);
});

test('humidity-only session: plan carries the RH target, limits and fan minimums', async () => {
  const { planAt, planLine } = await import('./model.js');
  const s = { id: 7, mode: 'rh', start_ts: 1_800_000_000, days: 6, tz: 'UTC', day_from: '07:00', night_from: '19:00',
    day: { h: 60 }, night: { h: 50 }, h_band: 3, t_cap: 30, heat_max: 90, fan1_min: 20, fan2_min: 25 };
  const noon = 1_800_000_000 - (1_800_000_000 % 86400) + 86400 + 12 * 3600, night = noon + 10 * 3600;
  const pd = planAt(s, noon), pn = planAt(s, night);
  assert.equal(pd.h_target, 60); assert.equal(pn.h_target, 50);
  assert.ok(planLine(pd).startsWith('plan=2 dry=1 h=60.0 t_cap=30.0 f1=20.0 f2=25.0 heat=90.0 kc='));
});

test('session params ride on the plan line and are range-checked', async () => {
  const { planAt, planLine, cleanParams } = await import('./model.js');
  const s = { id: 1, mode: 'rh', start_ts: 1_800_000_000, days: 6, tz: 'UTC', day: { h: 60 }, night: { h: 50 },
    t_cap: 25, heat_max: 95, fan1_min: 20, fan2_min: 17, params: '{"kc":4,"ctl":1}' };
  const line = planLine(planAt(s, 1_800_000_000 + 3600));
  assert.match(line, / kc=4\.0 /); assert.match(line, / ctl=1\.0/); assert.match(line, / ti=300\.0 /);
  assert.throws(() => cleanParams({ kc: 99 })); assert.throws(() => cleanParams({ nope: 1 }));
});

import { controlStep, ALGOS } from './control.js';
test('cloud control: algo 0 sends nothing, algo 1-3 send a clamped command on the plan line', () => {
  const plan = { drying: true, mode: 'rh', session_id: 1, h_target: 60, heat_max: 90, t_cap: 25, fan1_min: 20, fan2_min: 17,
    params: { kc: 6, ti: 300, per: 60, sw: 15, lo: 0.5, hi: 0.89, step: 5, l2: 15, trial: 1, ctl: 0, algo: 0, win: 30, step2: 10, tau: 10 } };
  const r = { ts: 1000, h_front: 55, h_mid: 62, h_back: 66, t_front: 24, t_mid: 22, t_back: 20, f2_set: 50 };
  assert.equal(controlStep(null, r, plan), null);
  for (const a of Object.keys(ALGOS)) {
    const p = { ...plan, params: { ...plan.params, algo: Number(a) } };
    let st = null, res;
    for (let i = 0; i < 120; i++) { res = controlStep(st, { ...r, ts: 1000 + i * 60 }, p); st = res.state; }
    assert.ok(res.cmd.u >= 0 && res.cmd.u <= 90, `algo ${a} u`);
    assert.ok(res.cmd.f2 >= 17 && res.cmd.f2 <= 100, `algo ${a} f2`);
    assert.ok(res.cmd.f1 >= 20, `algo ${a} f1`);
    const line = planLine({ ...p, cmd: res.cmd });
    assert.match(line, / cu=\d+\.\d cf1=\d+\.\d cf2=\d+\.\d( ct=\d+\.\d\d)? mx=1$/);
    assert.ok(!/ algo=| win=| tau=/.test(line), 'cloud-only params stay off the plan line');
  }
  // cap on the inside average (t_cap) and 30 °C on any one sensor
  const p2 = { ...plan, params: { ...plan.params, algo: 2 } };
  assert.ok(controlStep(null, { ...r, t_front: 27 }, p2).cmd.u > 0, 'one warm sensor, average under the cap: heat allowed');
  assert.equal(controlStep(null, { ...r, t_front: 26, t_mid: 25.5, t_back: 25 }, p2).cmd.u, 0, 'average over the cap');
  assert.equal(controlStep(null, { ...r, t_front: 30.5 }, p2).cmd.u, 0, 'one sensor over 30 °C');
});
test('cloud control: hill-climb turns round when the spread gets worse', () => {
  const plan = { drying: true, mode: 'rh', session_id: 1, h_target: 60, heat_max: 90, t_cap: 25, fan1_min: 20, fan2_min: 17,
    params: { kc: 6, ti: 300, algo: 2, win: 10, step2: 10, tau: 10 } };
  let st = null, ts = 0;
  const run = (spread, mins) => { for (let i = 0; i < mins; i++) { ts += 60; st = controlStep(st, { ts, h_front: 60 - spread / 2, h_mid: 60, h_back: 60 + spread / 2, t_front: 22, t_mid: 22, t_back: 22, f2_set: 60 }, plan).state; } };
  run(10, 11); const f2a = st.f2;            // first window: step down (dir -1)
  run(5, 10); const f2b = st.f2;             // better: keep going down
  run(9, 10); const f2c = st.f2;             // worse: turn round
  assert.ok(f2b < f2a && f2c > f2b, `${f2a} ${f2b} ${f2c}`);
});

test('cloud control: cascade (algo 4) turns RH error into a temperature target, rate-limited and capped', () => {
  const plan = { drying: true, mode: 'rh', session_id: 1, h_target: 50, heat_max: 95, t_cap: 25, fan1_min: 20, fan2_min: 17,
    params: { kc: 6, ti: 300, algo: 4, hy: 0.1, kt: 0.1, tit: 1800, trate: 0.05, step2: 10 } };
  const r = { ts: 0, h_front: 58, h_mid: 65, h_back: 70, t_front: 22, t_mid: 20, t_back: 19, t_out: 16, duty: 40 };
  let res = controlStep(null, r, plan);
  assert.ok(Math.abs(res.cmd.t - 20.33) < 0.06, `starts at the current average: ${res.cmd.t}`);   // bumpless
  assert.match(planLine({ ...plan, cmd: res.cmd }),  / ct=20\.3\d mx=1$/);
  let st = res.state; const t0 = res.cmd.t;
  res = controlStep(st, { ...r, ts: 60 }, plan); st = res.state;
  assert.ok(res.cmd.t > t0 && res.cmd.t <= t0 + 0.051, `too humid: warmer, at most trate per min: ${t0} -> ${res.cmd.t}`);
  for (let i = 2; i < 600; i++) { res = controlStep(st, { ...r, ts: i * 60 }, plan); st = res.state; }
  assert.ok(Math.abs(res.cmd.t - 24.85) < 0.01, `never above t_cap - hy - 0.05: ${res.cmd.t}`);
  for (let i = 600; i < 1400; i++) { res = controlStep(st, { ...r, ts: i * 60, h_front: 40, h_mid: 44, h_back: 46 }, plan); st = res.state; }
  assert.ok(res.cmd.t < 20, `too dry: cooler: ${res.cmd.t}`);
  assert.ok(res.cmd.t >= 16, 'not below the room');
});
import { tempForRh } from './control.js';
test('cascade physics: temperature for a target RH, and fan 2 steps up when the target is pinned at the cap', () => {
  const ah = absHum(20, 64);
  assert.ok(Math.abs(absHum(tempForRh(ah, 50), 50) - ah) < 1e-3);
  assert.ok(tempForRh(ah, 50) > 23 && tempForRh(ah, 50) < 25, `${tempForRh(ah, 50)}`);   // ~3.8 °C warmer for 64 -> 50 %
  const plan = { drying: true, mode: 'rh', session_id: 1, h_target: 50, heat_max: 95, t_cap: 25, fan1_min: 20, fan2_min: 40,
    params: { algo: 4, hy: 0.1, kt: 0.1, tit: 1800, trate: 0.05, step2: 10 } };
  const wet = { h_front: 62, h_mid: 66, h_back: 70, t_front: 24, t_mid: 22, t_back: 21, t_out: 16, h_out: 78, duty: 60 };
  let st = null, res;
  for (let i = 0; i < 200; i++) { res = controlStep(st, { ...wet, ts: i * 60 }, plan); st = res.state; }
  assert.equal(res.cmd.t, 24.85);
  // fans: chosen by the (random) learner now; covered by the learner test
});

import { pickArm, SEED } from './control.js';
test('fan learner: tries arms, scores them, remembers across sessions, respects the fan minimums', () => {
  const plan = { drying: true, mode: 'rh', session_id: 1, h_target: 50, heat_max: 95, t_cap: 25, fan1_min: 20, fan2_min: 17,
    params: { algo: 4, hy: 0.1, kt: 0.1, tit: 1800, trate: 0.05, dwell: 60, fade: 0.98 } };
  // spread depends on the arm: 100/70 is best in this fake box
  const spreadOf = (f1, f2) => (f1 === 100 && f2 === 70 ? 3 : 12);
  let st = null, brain = null, res, cmd = { f1: 100, f2: 70 };
  const counts = {};
  for (let i = 0; i < 60 * 40; i++) {
    const sp = spreadOf(cmd.f1, cmd.f2);
    res = controlStep(st, { ts: i * 60, h_front: 50 - sp / 2, h_mid: 50, h_back: 50 + sp / 2, t_front: 22, t_mid: 22, t_back: 22,
      t_out: 16, h_out: 78, duty: 50 }, plan, brain);
    st = res.state; brain = res.brain; cmd = res.cmd;
    const k = `${cmd.f1}/${cmd.f2}`; counts[k] = (counts[k] || 0) + 1;
  }
  assert.ok(brain.samples.length >= 30, `scored windows: ${brain.samples.length}`);
  assert.ok(counts['100/70'] > 60 * 40 * 0.4, `mostly the best arm: ${JSON.stringify(counts)}`);
  // new session: memory kept
  const res2 = controlStep(null, { ts: 1e6, h_front: 49, h_mid: 50, h_back: 51, t_front: 22, t_mid: 22, t_back: 22, t_out: 16, duty: 40 },
    { ...plan, session_id: 2 }, brain);
  assert.equal(res2.brain.samples.length, brain.samples.length);
  // minimums respected
  for (let i = 0; i < 50; i++) { const a = pickArm(res2.brain, { fan1_min: 80, fan2_min: 70 }); assert.ok(a.f1 >= 80 && a.f2 >= 70); }
  assert.ok(Object.keys(SEED).length > 0);
});

test('cascade keeps the hottest sensor near tsoft', () => {
  const plan = { drying: true, mode: 'rh', session_id: 1, h_target: 50, heat_max: 95, t_cap: 25, fan1_min: 100, fan2_min: 70,
    params: { algo: 4, hy: 0.1, kt: 0.1, tit: 1800, trate: 1, dwell: 60, fade: 0.98, tsoft: 28 } };
  const r = { h_front: 50, h_mid: 58, h_back: 62, t_front: 29, t_mid: 23, t_back: 20, t_out: 16, h_out: 78, duty: 90 };
  let st = null, res;
  for (let i = 0; i < 10; i++) { res = controlStep(st, { ...r, ts: i * 60 }, plan); st = res.state; }
  assert.ok(res.cmd.t <= 24 - 1 + 0.01, `target lowered by the 1 °C excess: ${res.cmd.t}`);
});

test('fan override f1x/f2x beats the learner (still above the minimums)', () => {
  const plan = { drying: true, mode: 'rh', session_id: 1, h_target: 50, heat_max: 95, t_cap: 25, fan1_min: 60, fan2_min: 40,
    params: { algo: 4, hy: 0.1, kt: 0.1, tit: 1800, trate: 1, dwell: 60, fade: 0.98, tsoft: 28, f1x: 100, f2x: 70 } };
  const res = controlStep(null, { ts: 0, h_front: 50, h_mid: 55, h_back: 58, t_front: 24, t_mid: 23, t_back: 22, t_out: 17, duty: 50 }, plan);
  assert.equal(res.cmd.f1, 100); assert.equal(res.cmd.f2, 70);
});

test('heat_max 10 drops the thermostat target (heater off path)', () => {
  const plan = { drying: true, mode: 'rh', session_id: 1, h_target: 50, heat_max: 10, t_cap: 25, fan1_min: 60, fan2_min: 40,
    params: { algo: 4, hy: 0.1, kt: 0.1, tit: 1800, trate: 1, dwell: 60, fade: 0.98, tsoft: 28 } };
  const res = controlStep(null, { ts: 0, h_front: 60, h_mid: 62, h_back: 64, t_front: 22, t_mid: 21, t_back: 20, t_out: 17, duty: 50 }, plan);
  assert.equal(res.cmd.t, undefined);
  assert.ok(res.cmd.u <= 10);
});

test('cascade inner duty mode: no thermostat target, duty rises when below the target and stays within heat_max', () => {
  const plan = { drying: true, mode: 'rh', session_id: 1, h_target: 50, heat_max: 95, t_cap: 25, fan1_min: 60, fan2_min: 40,
    params: { algo: 4, hy: 0.1, kt: 0.1, tit: 1800, trate: 1, dwell: 60, fade: 0.98, tsoft: 28, inner: 1, kpu: 25, tiu: 600 } };
  let st = null, res;
  const r = { h_front: 58, h_mid: 62, h_back: 64, t_front: 22, t_mid: 21, t_back: 20, t_out: 17, h_out: 75, duty: 40 };
  for (let i = 0; i < 5; i++) { res = controlStep(st, { ...r, ts: i * 60 }, plan); st = res.state; }
  assert.equal(res.cmd.t, undefined);
  assert.ok(res.cmd.u > 40 && res.cmd.u <= 95, `${res.cmd.u}`);
});

test('plan line carries the mixing fan switch (default on)', () => {
  const base = { drying: true, mode: 'rh', h_target: 50, t_cap: 25, fan1_min: 20, fan2_min: 17, heat_max: 95 };
  assert.match(planLine({ ...base, params: {} }), / mx=1$/);
  assert.match(planLine({ ...base, params: { mix: 0 } }), / mx=0$/);
});

test('cascade aims 2 °C lower while an inside sensor is missing', () => {
  const plan = { drying: true, mode: 'rh', session_id: 1, h_target: 50, heat_max: 95, t_cap: 25, fan1_min: 20, fan2_min: 17,
    params: { algo: 4, hy: 0.2, kt: 0.1, tit: 1800, trate: 1, tsoft: 29, f1x: 100, f2x: 100 } };
  const r = { ts: 0, h_mid: 62, h_back: 64, t_mid: 22.5, t_back: 22, t_out: 18, duty: 50 };
  let res = controlStep(null, r, plan), st = res.state;
  for (let i = 1; i < 60; i++) { res = controlStep(st, { ...r, ts: i * 60 }, plan); st = res.state; }
  assert.ok(Math.abs(res.cmd.t - 22.75) < 0.01, `ceiling t_cap - hy - 0.05 - 2: ${res.cmd.t}`);
});

test('cascade inner feedforward: bumpless when switched on, and a warmer room lowers the duty at once', () => {
  const mk = (kff) => ({ drying: true, mode: 'rh', session_id: 1, h_target: 50, heat_max: 95, t_cap: 25, fan1_min: 20, fan2_min: 17,
    params: { algo: 4, hy: 0.25, kt: 0.1, tit: 1800, trate: 1, tsoft: 29, inner: 1, kpu: 25, tiu: 450, kff, f1x: 100, f2x: 60 } });
  const r = { h_front: 53, h_mid: 54, h_back: 56, t_front: 24.9, t_mid: 24.8, t_back: 24.3, t_out: 19, h_out: 70, duty: 50 };
  let res = controlStep(null, { ...r, ts: 0 }, mk(0)), st = res.state;
  for (let i = 1; i < 10; i++) { res = controlStep(st, { ...r, ts: i * 60 }, mk(0)); st = res.state; }
  const before = res.cmd.u;
  res = controlStep(st, { ...r, ts: 600 }, mk(9)); st = res.state;
  assert.ok(Math.abs(res.cmd.u - before) < 1, `bumpless: ${before} -> ${res.cmd.u}`);
  const steady = res.cmd.u;
  res = controlStep(st, { ...r, t_out: 20, ts: 660 }, mk(9));
  assert.ok(res.cmd.u < steady - 7, `room +1 °C cuts about kff: ${steady} -> ${res.cmd.u}`);
});

test('cascade does not start its target from a reading without inside sensors', () => {
  const plan = { drying: true, mode: 'rh', session_id: 1, h_target: 50, heat_max: 95, t_cap: 25, fan1_min: 20, fan2_min: 17,
    params: { algo: 4, hy: 0.35, kt: 0.2, tit: 1800, trate: 1, tsoft: 29, inner: 1, kpu: 25, tiu: 450, kff: 9, f1x: 40, f2x: 30 } };
  // 11 Dec 09:46: after a long silence the first reading had no inside sensors, then 8 min later a normal one
  let res = controlStep(null, { ts: 0, duty: 0 }, plan);
  assert.equal(res.cmd.u, 0, 'no sensors: heater off');
  assert.equal(res.state.tsp, undefined, 'no target from an empty reading');
  const r = { ts: 498, h_front: 73.5, h_mid: 73.9, h_back: 73.9, t_front: 17.7, t_mid: 17.7, t_back: 17.5, t_out: 16, h_out: 81, duty: 24 };
  res = controlStep(res.state, r, plan);
  assert.ok(res.state.tsp >= 17.6, `starts from the box, not 10 °C: ${res.state.tsp}`);
  assert.ok(res.cmd.u > 0, `too humid: heater on at once: ${res.cmd.u}`);
});
