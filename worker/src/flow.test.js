import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../public/flow.js';

const G = F.makeGrid();
const FL = F.solveFlow(G);

test('flow: all air entering the vents crosses every horizontal plane', () => {
  for (const j of [3, Math.floor(G.ny / 2), G.ny - 4]) {
    let s = 0;
    for (let k = 0; k < G.nz; k++) for (let i = 0; i < G.nx; i++) s += FL.fy[G.idx(i, j, k)];
    assert.ok(Math.abs(s - 1) < 1e-3, `plane ${j}: ${s}`);
  }
});

test('flow: mean chamber speed is Q / cross-section', () => {
  const Q = 60 / 3600, at = F.sampler(G, FL.vy);
  const v = at(0, 0.6, 0) * Q, mean = Q / ((F.GEO.x1 - F.GEO.x0) * (F.GEO.z1 - F.GEO.z0));
  assert.ok(v > mean * 0.6 && v < mean * 1.8, `${v} vs ${mean}`);
});

test('calibration recovers a field built from its own shape', () => {
  const S = F.sources(G), Q = 60 / 3600;
  const shape = F.solveScalar(G, FL, Q, 1e-3, S.wet), at = F.sampler(G, shape);
  const pts = [[0.29, 0.24, 0.11], [0, 0.48, 0], [-0.29, 0.74, -0.13]].map(([x, y, z]) => ({ x, y, z, v: 7 + 0.02 * at(x, y, z) }));
  const f = F.fit(G, [{ K: 1e-3, field: shape }], pts, 7);
  assert.ok(Math.abs(f.beta - 0.02) < 1e-6 && f.rms < 1e-6);
});

test('correction makes the field pass through every sensor', () => {
  const S = F.sources(G), Q = 60 / 3600;
  const shape = F.solveScalar(G, FL, Q, 1e-3, S.wet);
  const pts = F.mirrored([[0.19, 0.30, 0.15, 9.5], [0, 0.47, -0.01, 8.8], [-0.19, 0.64, -0.17, 7.9]].map(([x, y, z, v]) => ({ x, y, z, v })));
  const f = F.fit(G, [{ K: 1e-3, field: shape }], pts, 7);
  const c = Float32Array.from(shape, (v) => 7 + f.beta * v);
  F.correct(G, c, pts);
  const at = F.sampler(G, c);
  for (const p of pts) assert.ok(Math.abs(at(p.x, p.y, p.z) - p.v) < 0.02, `${p.v} vs ${at(p.x, p.y, p.z)}`);
});
