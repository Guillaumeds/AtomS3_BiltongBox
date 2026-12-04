// Runs the chamber model off the main thread. Shapes are solved once at a nominal flow: the steady
// solution depends on Q and K only through Q/K, so a shape solved with K at Q0 is the shape for
// K·Q/Q0 at Q. The sensor fit then picks the best shape and scales it.
import * as F from './flow.js';

const Q0 = 60 / 3600;
let G, FL, shapes;

function init() {
  G = F.makeGrid();
  FL = F.solveFlow(G);
  const S = F.sources(G);
  const Ks = [3e-4, 1e-3, 3e-3];
  shapes = { heat: [], wet: [], age: [] };
  for (const key of ['wet', 'heat', 'age']) for (const K of Ks) shapes[key].push({ K, field: F.solveScalar(G, FL, Q0, K, S[key]) });
  postMessage({
    type: 'grid', nx: G.nx, ny: G.ny, nz: G.nz, hx: G.hx, hy: G.hy, hz: G.hz, geo: F.GEO,
    vx: FL.vx, vy: FL.vy, vz: FL.vz, solid: G.solid,
  });
}

function fillSolid(f) {   // solid cells take the mean of fluid neighbours (smooth texture sampling)
  const { nx, ny, nz, solid, idx } = G;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const n = idx(i, j, k); if (!solid[n]) continue;
    let s = 0, c = 0;
    for (const m of [n + nx, n - nx]) if (m >= 0 && m < f.length && !solid[m]) { s += f[m]; c++; }
    f[n] = c ? s / c : f[n];
  }
  return f;
}

function update(d) {
  const inside = ['front', 'mid', 'back'].filter((k) => d.t[k] != null && d.h[k] != null);
  if (inside.length < 2 || d.t.out == null || d.h.out == null) { postMessage({ type: 'field', ok: false }); return; }
  const P = d.pos;
  const tPts = F.mirrored(inside.map((k) => ({ ...P[k], v: d.t[k] })));
  const ahPts = F.mirrored(inside.map((k) => ({ ...P[k], v: F.absHum(d.t[k], d.h[k]) })));
  const ahOut = F.absHum(d.t.out, d.h.out);
  const tf = F.fit(G, d.heater ? shapes.heat : shapes.age, tPts, d.t.out);
  const hf = F.fit(G, shapes.wet, ahPts, ahOut);
  const N = G.N, T = new Float32Array(N), AH = new Float32Array(N), RH = new Float32Array(N);
  for (let n = 0; n < N; n++) {
    T[n] = d.t.out + tf.beta * tf.field[n];
    AH[n] = ahOut + hf.beta * hf.field[n];
  }
  // pass exactly through every sensor (and its mirror image)
  F.correct(G, T, tPts); F.correct(G, AH, ahPts);
  fillSolid(T); fillSolid(AH);
  for (let n = 0; n < N; n++) RH[n] = F.relHum(T[n], AH[n]);
  // model check at the sensor positions (unmirrored)
  const at = (f) => F.sampler(G, f);
  const sT = at(T), sRH = at(RH);
  const check = Object.fromEntries(inside.map((k) => [k, { t: sT(P[k].x, P[k].y, P[k].z), h: sRH(P[k].x, P[k].y, P[k].z) }]));
  const scale = d.Q / Q0;
  postMessage({
    type: 'field', ok: true, T, RH, AH, check,
    fitT: { rms: tf.rms, K: tf.K * scale, source: d.heater ? 'heater pads' : 'residence time' },
    fitH: { rms: hf.rms, K: hf.K * scale },
  }, [T.buffer, RH.buffer, AH.buffer]);
}

onmessage = (e) => {
  if (e.data.type === 'init') init();
  else if (e.data.type === 'update' && G) update(e.data);
};
