// Pure functions: drying schedule and air physics. No I/O, unit-tested in model.test.js.

// ---------- schedule ----------
// A session: { start_ts, days, tz, day_from:'07:00', night_from:'19:00',
//              day:{t_lo,t_hi,h}, night:{t_lo,t_hi,h}, h_band }
// h is the humidity target; the box runs "humid mode" (more extraction) above h + band
// and drops back below h - band.

const hm = (s) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s || '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

// Minutes after local midnight in an IANA time zone.
export function localMinutes(ts, tz) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'UTC', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(f.formatToParts(new Date(ts * 1000)).map((x) => [x.type, x.value]));
  return Number(p.hour) * 60 + Number(p.minute);
}

export function phaseAt(session, ts) {
  const d = hm(session.day_from) ?? 420, n = hm(session.night_from) ?? 1140;
  const m = localMinutes(ts, session.tz);
  const isDay = d < n ? m >= d && m < n : m >= d || m < n;
  return isDay ? 'day' : 'night';
}

const parseParams = (p) => { try { return typeof p === 'string' ? JSON.parse(p) || {} : p || {}; } catch { return {}; } };
export const sessionEnd = (s) => s.start_ts + Math.round(s.days * 86400);

// What the box should do now. null = no session running: leave the box on its own settings.
export function planAt(session, ts) {
  if (!session || session.status === 'cancelled') return null;
  const end = sessionEnd(session);
  if (ts < session.start_ts) return null;
  if (ts >= end) return ts < end + 3600 ? { drying: false, phase: 'done', session_id: session.id } : null;
  const phase = phaseAt(session, ts);
  const p = session[phase];
  const band = session.h_band ?? 3;
  const progress = (ts - session.start_ts) / (end - session.start_ts);
  if (session.mode === 'rh') {
    // Humidity only: the box chooses temperature and airflow (docs/control-plan.md).
    return {
      drying: true, mode: 'rh', phase, session_id: session.id, progress,
      h_target: p.h, h_min: Math.max(0, p.h - band), h_max: Math.min(100, p.h + band),
      t_cap: session.t_cap ?? 30, heat_max: session.heat_max ?? 90,
      fan1_min: session.fan1_min ?? 20, fan2_min: session.fan2_min ?? 20,
      params: { ...Object.fromEntries(Object.entries(PARAMS).map(([k, v]) => [k, v[2]])), ...parseParams(session.params) },
    };
  }
  return {
    drying: true, phase, session_id: session.id,
    t_min: p.t_lo, t_max: p.t_hi,
    h_min: Math.max(0, p.h - band), h_max: Math.min(100, p.h + band),
    progress: (ts - session.start_ts) / (end - session.start_ts),
  };
}

// Controller tuning a session can override (docs/control-plan.md, docs/operator.md). key: [min, max, default]
export const PARAMS = {
  kc: [0.5, 40, 6],        // PI gain, heater % per %RH
  ti: [60, 3600, 300],     // PI integral time, s
  per: [30, 1800, 360],    // heater time-proportioning period, s
  sw: [5, 60, 30],         // shortest heater on/off piece and relay lockout, s
  lo: [0.1, 0.9, 0.5],     // fan loop: raise fan 2 when heater demand < lo x heater max
  hi: [0.2, 1, 0.89],      // fan loop: lower fan 2 when heater demand > hi x heater max
  step: [1, 20, 5],        // fan loop step, %
  l2: [5, 120, 15],        // fan loop interval, min
  trial: [0, 1, 1],        // fan 1 split trials (90 min at 100 % every 6 h)
  ctl: [0, 3, 0],          // RH the PI loop holds: 0 average, 1 wettest sensor, 2 driest, 3 middle sensor
  algo: [0, 4, 0],         // 0 firmware loops; 1+ cloud controller in worker/src/control.js (1 pi, 2 even, 3 steady, 4 cascade)
  win: [10, 180, 30],      // cloud hill-climb window, min (algo 2, 3)
  step2: [2, 20, 10],      // cloud hill-climb fan 2 step, % (algo 2, 3)
  tau: [1, 60, 10],        // algo 3: heater duty smoothing, min
  hy: [0.05, 2, 0.1],      // algo 4 thermostat (on the box): heater ON below the target, OFF at target + hy, °C
  kt: [0.05, 2, 0.1],      // algo 4: proportional trim on top of the physics target, °C per %RH (also the trim's integral gain)
  tit: [120, 7200, 1800],  // algo 4: integral time of the RH -> temperature loop, s
  trate: [0.01, 1, 0.05],  // algo 4: fastest the temperature target may move, °C per minute
  tsoft: [20, 34, 28],     // algo 4: soft limit for the hottest single sensor, °C (the box cuts at tabs)
  tabs: [25, 35, 30],      // hottest single sensor allowed, °C: owner's limit 30, raised only for owner-approved experiments
  f1x: [0, 100, 0],        // algo 4: force fan 1 to this % (0 = the learner chooses); for experiments
  f2x: [0, 100, 0],        // algo 4: force fan 2 to this % (0 = the learner chooses)
  inner: [0, 1, 0],        // algo 4: 0 the box's on/off thermostat holds the target; 1 cloud PI -> near-continuous duty (per/sw)
  kpu: [5, 100, 25],       // algo 4 inner 1: heater % per °C below the target
  tiu: [60, 3600, 600],    // algo 4 inner 1: integral time, s
  kff: [0, 30, 0],         // algo 4 inner 1: feedforward, heater % per °C of target above the room (0 = off)
  mix: [0, 1, 1],          // relay 2 mixing fan inside the chamber: 1 on, 0 off (box turns it on if the cloud goes quiet)
  dwell: [30, 240, 60],    // algo 4 fan learner: minutes each fan combination is held (first 20 min settle, not scored)
  fade: [0.9, 1, 0.98],    // algo 4 fan learner: old evidence weight kept per new scored window
};
// Params the firmware reads from the plan line (the rest are for the cloud controller only).
export const FW_PARAMS = ['kc', 'ti', 'per', 'sw', 'lo', 'hi', 'step', 'l2', 'trial', 'ctl', 'hy', 'tabs'];
export function cleanParams(o) {
  const out = {};
  for (const [k, v] of Object.entries(o || {})) {
    if (!PARAMS[k]) throw new Error(`unknown param ${k}`);
    const x = Number(v), [lo, hi] = PARAMS[k];
    if (!Number.isFinite(x) || x < lo || x > hi) throw new Error(`param ${k} must be ${lo}..${hi}`);
    out[k] = x;
  }
  return out;
}

// One-line plan the firmware parses with sscanf (no JSON parser needed on the device).
export function planLine(plan) {
  if (!plan) return 'plan=0';
  if (!plan.drying) return 'plan=1 dry=0';
  const f = (x) => Number(x).toFixed(1);
  if (plan.mode === 'rh')
    return `plan=2 dry=1 h=${f(plan.h_target)} t_cap=${f(plan.t_cap)} f1=${f(plan.fan1_min)} f2=${f(plan.fan2_min)} heat=${f(plan.heat_max)}` +
      Object.entries(plan.params || {}).filter(([k]) => FW_PARAMS.includes(k))
        .map(([k, v]) => ` ${k}=${Number(v).toFixed(k === 'lo' || k === 'hi' ? 2 : 1)}`).join('') +
      (plan.cmd ? ` cu=${f(plan.cmd.u)} cf1=${f(plan.cmd.f1)} cf2=${f(plan.cmd.f2)}` +
        (plan.cmd.t != null ? ` ct=${Number(plan.cmd.t).toFixed(2)}` : '') : '') +
      ` mx=${(plan.params?.mix ?? 1) >= 0.5 ? 1 : 0}`;
  return `plan=1 dry=1 t_min=${f(plan.t_min)} t_max=${f(plan.t_max)} h_min=${f(plan.h_min)} h_max=${f(plan.h_max)}`;
}

// ---------- air physics ----------
// Saturation vapour pressure (hPa), Magnus over water.
export const svp = (t) => 6.112 * Math.exp((17.62 * t) / (243.12 + t));
// Absolute humidity, g of water per m³ of air.
export const absHum = (t, rh) => (t == null || rh == null ? null : (216.7 * (rh / 100) * svp(t)) / (273.15 + t));
export function dewPoint(t, rh) {
  if (t == null || rh == null || rh <= 0) return null;
  const g = Math.log(rh / 100) + (17.62 * t) / (243.12 + t);
  return (243.12 * g) / (17.62 - g);
}
// Vapour pressure deficit, kPa: how hungry the air is for water.
export const vpd = (t, rh) => (t == null || rh == null ? null : (svp(t) * (1 - rh / 100)) / 10);

// Free-air flow of the fans, m³/h. Fan 2 = three 120 mm fans, fan 1 = one 40 mm fan.
// Nominal: 120 mm ≈ 100 m³/h at 1800 rpm, 40 mm ≈ 10 m³/h at 6000 rpm; flow ∝ rpm.
// The box restricts the flow; FLOW_EFFICIENCY is a first guess, refined once measured.
export const FAN = {
  fan1: { count: 1, m3h: 10, rpm: 6000 },
  fan2: { count: 3, m3h: 100, rpm: 1800 },
  efficiency: 0.45,
};
export function airflow(r) {
  const one = (f, rpm, pct) => {
    let x = rpm > 0 ? rpm / f.rpm : (pct || 0) / 100;
    return Math.max(0, Math.min(1.3, x)) * f.m3h * f.count * FAN.efficiency;
  };
  return one(FAN.fan1, r.rpm1, r.fan1) + one(FAN.fan2, r.rpm2, r.fan2);
}

// Water carried out of the box, g/h: extracted air minus what came in through the vents.
export function waterRate(r) {
  const ai = absHum(r.t_avg, r.h_avg), ao = absHum(r.t_out, r.h_out);
  if (ai == null || ao == null) return null;
  return Math.max(0, ai - ao) * airflow(r);
}

// Integrate water removed (grams) over a reading series sorted by ts.
export function waterRemoved(rows, maxGap = 600) {
  let g = 0;
  for (let i = 1; i < rows.length; i++) {
    const dt = rows[i].ts - rows[i - 1].ts;
    if (dt <= 0 || dt > maxGap) continue;
    const w = waterRate(rows[i]);
    if (w != null) g += (w * dt) / 3600;
  }
  return g;
}

// Spread inside the box: max - min of the three inside positions.
export function spread(r, k) {
  const v = [r[`${k}_front`], r[`${k}_mid`], r[`${k}_back`]].filter((x) => x != null);
  return v.length < 2 ? null : Math.max(...v) - Math.min(...v);
}

// Share of time a value sat inside [lo, hi].
export function inBand(rows, key, loKey, hiKey) {
  let n = 0, ok = 0;
  for (const r of rows) {
    if (r[key] == null || r[loKey] == null || r[hiKey] == null || !r.drying) continue;
    n++;
    if (r[key] >= r[loKey] - 0.5 && r[key] <= r[hiKey] + 0.5) ok++;
  }
  return n ? ok / n : null;
}
