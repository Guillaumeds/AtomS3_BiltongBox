// Chamber air model for the Biltong Box. Pure JS (runs in a Web Worker and in node tests).
//
// Geometry (metres, x across, y up, z toward the glass doors), inside the cabinet only:
//   floor with two Ø130 mm inlet holes, centred in the left and right halves;
//   two stainless trays just above them (solid plates, air goes round their edges);
//   three hanging bars across the width at mid height;
//   a board 40 mm below the cabinet top with two Ø130 mm outlet holes above the inlets.
//   Above the board (the 40 mm plenum) the 40 mm fan (back) and the three 120 mm fans (top box)
//   extract the air: all four fans pull through the two outlet holes.
//
// Physics:
//   1. Flow: incompressible potential flow, ∇²φ = 0 with the fans' volume flow Q entering through
//      the inlet holes and leaving through the outlet holes, no flow through walls, trays or the board.
//      Velocity v = ∇φ. Mass is conserved exactly cell by cell, so the speed through each opening is
//      Q / area and the mean speed in the open chamber is Q / cross-section. It does not model
//      recirculation eddies or buoyancy; at these speeds the fans dominate (see DOCS in the page).
//   2. Scalars: steady advection–diffusion, v·∇c = ∇·(K∇c) + S, upwind finite volume.
//      K is an effective (turbulent) diffusivity. Inlet air carries the ambient value.
//      Heat source: heater pads on the trays. Moisture source: the meat zone below the bars.
//   3. Calibration: field = ambient + β · shape. For each candidate K the shape is solved, β is fitted
//      by least squares to the three inside sensors, and the K with the smallest error is kept.
//      Left/right symmetry is built in (the geometry is symmetric), so the front-right sensor stands
//      for the front-left too.

export const GEO = {
  x0: -0.382, x1: 0.382,          // inner side walls
  y0: 0.128, y1: 0.806,           // floor top → underside of the board (board 12 mm, 40 mm plenum above)
  z0: -0.182, z1: 0.162,          // back panel → inside of the doors
  holeR: 0.065,
  holes: [[-0.191, 0], [0.191, 0]],      // x, z of both inlet and outlet hole pairs
  trayY: 0.158,                           // tray floor, on 30 mm wooden blocks; the tray is solid to the air
  trayW: 0.38, trayD: 0.30,               // each tray: full half-width (touching each other and the sides)
  barY: 0.467, barZ: [-0.09, -0.01, 0.07], barR: 0.008,
  meat: { y0: 0.2, y1: 0.455, x: 0.34 },  // where meat hangs below the bars
  plenum: { y0: 0.818, y1: 0.858 },
};

export function makeGrid(h = 0.019) {
  const g = GEO;
  const nx = Math.round((g.x1 - g.x0) / h), ny = Math.round((g.y1 - g.y0) / h), nz = Math.round((g.z1 - g.z0) / h);
  const hx = (g.x1 - g.x0) / nx, hy = (g.y1 - g.y0) / ny, hz = (g.z1 - g.z0) / nz;
  const N = nx * ny * nz;
  const solid = new Uint8Array(N), qin = new Float32Array(N);   // qin: share of Q entering (+) / leaving (-)
  const idx = (i, j, k) => i + nx * (j + ny * k);
  const cx = (i) => g.x0 + (i + 0.5) * hx, cy = (j) => g.y0 + (j + 0.5) * hy, cz = (k) => g.z0 + (k + 0.5) * hz;
  let inN = 0, outN = 0;
  const inHole = (i, k) => g.holes.some(([x, z]) => (cx(i) - x) ** 2 + (cz(k) - z) ** 2 <= g.holeR ** 2);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = cx(i), y = cy(j), z = cz(k), n = idx(i, j, k);
    // trays: solid plates
    if (Math.abs(y - g.trayY) <= hy * 0.6 && g.holes.some(([hx_, hz_]) => Math.abs(x - hx_) <= g.trayW / 2 && Math.abs(z - hz_) <= g.trayD / 2)) solid[n] = 1;
    if (!solid[n] && j === 0 && inHole(i, k)) inN++;
    if (!solid[n] && j === ny - 1 && inHole(i, k)) outN++;
  }
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    if (inHole(i, k)) { qin[idx(i, 0, k)] = 1 / inN; qin[idx(i, ny - 1, k)] = -1 / outN; }
  }
  return { nx, ny, nz, hx, hy, hz, N, solid, qin, idx, cx, cy, cz, inN, outN };
}

// Potential flow for unit Q (1 m³/s). Returns face fluxes (m³/s) on +x, +y, +z faces of each cell.
export function solveFlow(G, iters = 1500, omega = 1.92) {
  const { nx, ny, nz, hx, hy, hz, N, solid, qin, idx } = G;
  const ax = (hy * hz) / hx, ay = (hx * hz) / hy, az = (hx * hy) / hz;   // conductances
  const phi = new Float64Array(N);
  for (let it = 0; it < iters; it++) {
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const n = idx(i, j, k); if (solid[n]) continue;
      let s = 0, a = 0, m;
      if (i > 0 && !solid[m = n - 1]) { s += ax * phi[m]; a += ax; }
      if (i < nx - 1 && !solid[m = n + 1]) { s += ax * phi[m]; a += ax; }
      if (j > 0 && !solid[m = n - nx]) { s += ay * phi[m]; a += ay; }
      if (j < ny - 1 && !solid[m = n + nx]) { s += ay * phi[m]; a += ay; }
      if (k > 0 && !solid[m = n - nx * ny]) { s += az * phi[m]; a += az; }
      if (k < nz - 1 && !solid[m = n + nx * ny]) { s += az * phi[m]; a += az; }
      if (!a) continue;
      // Σ a(φn − φ) = qin  (net outflow to neighbours equals what enters through the hole)
      const target = (s - qin[n]) / a;
      phi[n] += omega * (target - phi[n]);
    }
  }
  const fx = new Float32Array(N), fy = new Float32Array(N), fz = new Float32Array(N);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const n = idx(i, j, k); if (solid[n]) continue;
    if (i < nx - 1 && !solid[n + 1]) fx[n] = ax * (phi[n + 1] - phi[n]);
    if (j < ny - 1 && !solid[n + nx]) fy[n] = ay * (phi[n + nx] - phi[n]);
    if (k < nz - 1 && !solid[n + nx * ny]) fz[n] = az * (phi[n + nx * ny] - phi[n]);
  }
  // cell-centre velocity for unit Q (m/s per m³/s)
  const vx = new Float32Array(N), vy = new Float32Array(N), vz = new Float32Array(N);
  const Ax = hy * hz, Ay = hx * hz, Az = hx * hy;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const n = idx(i, j, k); if (solid[n]) continue;
    const q = qin[n];
    const xl = i > 0 ? fx[n - 1] : 0, xr = fx[n];
    const yl = j > 0 ? fy[n - nx] : Math.max(0, q), yr = j < ny - 1 ? fy[n] : Math.max(0, -q);
    const zl = k > 0 ? fz[n - nx * ny] : 0, zr = fz[n];
    vx[n] = (xl + xr) / 2 / Ax; vy[n] = (yl + yr) / 2 / Ay; vz[n] = (zl + zr) / 2 / Az;
  }
  return { fx, fy, fz, vx, vy, vz, phi };
}

// Steady advection–diffusion for a source pattern `src` (per cell, arbitrary units), inlet value 0.
// Q in m³/s, K in m²/s. Returns the field (same units as src / (m³/s)).
export function solveScalar(G, F, Q, K, src, iters = 600, omega = 1.5) {
  const { nx, ny, nz, hx, hy, hz, N, solid, qin, idx } = G;
  const kx = (K * hy * hz) / hx, ky = (K * hx * hz) / hy, kz = (K * hx * hy) / hz;
  const c = new Float64Array(N);
  const { fx, fy, fz } = F;
  for (let it = 0; it < iters; it++) {
    let change = 0, peak = 1e-12;
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const n = idx(i, j, k); if (solid[n]) continue;
      let diag = 0, rhs = src[n];
      const face = (m, flux, kk) => {        // flux > 0: from n to m
        if (solid[m]) return;
        const f = flux * Q;
        if (f > 0) diag += f; else rhs += -f * c[m];
        diag += kk; rhs += kk * c[m];
      };
      if (i > 0) face(n - 1, -fx[n - 1], kx);
      if (i < nx - 1) face(n + 1, fx[n], kx);
      if (j > 0) face(n - nx, -fy[n - nx], ky);
      if (j < ny - 1) face(n + nx, fy[n], ky);
      if (k > 0) face(n - nx * ny, -fz[n - nx * ny], kz);
      if (k < nz - 1) face(n + nx * ny, fz[n], kz);
      const q = qin[n] * Q;
      if (q < 0) diag += -q;            // leaves through the outlet carrying c
      // inlet carries 0 (ambient): adds q·0 to rhs, nothing to diag except balance of incoming flow
      if (diag <= 0) continue;
      const v = c[n] + omega * (rhs / diag - c[n]); change = Math.max(change, Math.abs(v - c[n])); c[n] = v; peak = Math.max(peak, Math.abs(v));
    }
    if (change < peak * 1e-4 && it > 20) { c.iters = it; break; }
  }
  return c;
}

export function sources(G) {
  const g = GEO, { N, nx, ny, nz, solid, idx, cx, cy, cz, hy } = G;
  const heat = new Float64Array(N), wet = new Float64Array(N), age = new Float64Array(N);
  let nh = 0, nw = 0, na = 0;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const n = idx(i, j, k); if (solid[n]) continue;
    const x = cx(i), y = cy(j), z = cz(k);
    age[n] = 1; na++;
    // heater pads: the air layer touching each tray (above and below the plate)
    const onTray = g.holes.some(([hx, hz]) => Math.abs(x - hx) <= g.trayW / 2 && Math.abs(z - hz) <= g.trayD / 2);
    if (onTray && Math.abs(y - g.trayY) <= hy * 1.7) { heat[n] = 1; nh++; }
    // meat hangs below each bar in a thin curtain
    if (y >= g.meat.y0 && y <= g.meat.y1 && Math.abs(x) <= g.meat.x && g.barZ.some((bz) => Math.abs(z - bz) <= 0.022)) { wet[n] = 1; nw++; }
  }
  for (let n = 0; n < N; n++) { heat[n] /= nh || 1; wet[n] /= nw || 1; age[n] /= na; }
  return { heat, wet, age };
}

// Trilinear sample of a cell-centred field at world (x, y, z). Solid cells are skipped by weight.
export function sampler(G, field) {
  const { nx, ny, nz, hx, hy, hz, idx, solid } = G, g = GEO;
  return (x, y, z) => {
    const fi = (x - g.x0) / hx - 0.5, fj = (y - g.y0) / hy - 0.5, fk = (z - g.z0) / hz - 0.5;
    const i0 = Math.max(0, Math.min(nx - 2, Math.floor(fi))), j0 = Math.max(0, Math.min(ny - 2, Math.floor(fj))), k0 = Math.max(0, Math.min(nz - 2, Math.floor(fk)));
    const tx = Math.max(0, Math.min(1, fi - i0)), ty = Math.max(0, Math.min(1, fj - j0)), tz = Math.max(0, Math.min(1, fk - k0));
    let s = 0, w = 0;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) {
      const n = idx(i0 + a, j0 + b, k0 + c); if (solid[n]) continue;
      const ww = (a ? tx : 1 - tx) * (b ? ty : 1 - ty) * (c ? tz : 1 - tz);
      s += ww * field[n]; w += ww;
    }
    return w > 1e-6 ? s / w : null;
  };
}

// ---- psychrometrics ----
export const svp = (t) => 6.112 * Math.exp((17.62 * t) / (243.12 + t));
export const absHum = (t, rh) => (216.7 * (rh / 100) * svp(t)) / (273.15 + t);
export const relHum = (t, ah) => Math.max(0, Math.min(100, (ah * (273.15 + t)) / (216.7 * svp(t)) * 100));

// Fit c = inlet + β·shape to the sensors, choosing the best K. pts: [{x,y,z,v}], shapes: [{K, field}]
export function fit(G, shapes, pts, inlet) {
  let best = null;
  for (const s of shapes) {
    const at = sampler(G, s.field);
    let num = 0, den = 0;
    const xs = pts.map((p) => at(p.x, p.y, p.z));
    pts.forEach((p, i) => { num += xs[i] * (p.v - inlet); den += xs[i] * xs[i]; });
    const beta = den > 0 ? num / den : 0;
    const res = pts.map((p, i) => p.v - (inlet + beta * xs[i]));
    const rms = Math.sqrt(res.reduce((a, r) => a + r * r, 0) / Math.max(1, pts.length));
    if (!best || rms < best.rms) best = { K: s.K, beta, rms, res, field: s.field };
  }
  return best;
}

// The physics fit has one scale factor, so it can't hit every sensor exactly. Add a smooth Gaussian
// correction (radius ell) that passes through the residuals, so the field matches every sensor while the
// solved shape still sets the pattern in between. Modifies field in place.
export function correct(G, field, pts, ell = 0.18) {
  const at = sampler(G, field), n = pts.length;
  const r = pts.map((p) => p.v - (at(p.x, p.y, p.z) ?? p.v));
  const phi = (a, b) => Math.exp(-((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2) / (2 * ell * ell));
  const A = pts.map((a) => pts.map((b) => phi(a, b)));
  // Gaussian elimination with partial pivoting
  const M = A.map((row, i) => [...row, r[i]]);
  for (let c = 0; c < n; c++) {
    let pv = c; for (let i = c + 1; i < n; i++) if (Math.abs(M[i][c]) > Math.abs(M[pv][c])) pv = i;
    [M[c], M[pv]] = [M[pv], M[c]];
    for (let i = 0; i < n; i++) if (i !== c) { const f = M[i][c] / M[c][c]; for (let k = c; k <= n; k++) M[i][k] -= f * M[c][k]; }
  }
  const w = M.map((row, i) => row[n] / row[i]);
  const { nx, ny, nz, hx, hy, hz, idx, solid } = G, g = GEO;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const m = idx(i, j, k); if (solid[m]) continue;
    const q = { x: g.x0 + (i + 0.5) * hx, y: g.y0 + (j + 0.5) * hy, z: g.z0 + (k + 0.5) * hz };
    let s = 0; for (let a = 0; a < n; a++) s += w[a] * phi(q, pts[a]);
    field[m] += s;
  }
  return field;
}

// Mirror a sensor to the other half too (left/right symmetry of the box).
export const mirrored = (pts) => pts.flatMap((p) => (Math.abs(p.x) > 0.02 ? [p, { ...p, x: -p.x }] : [p]));

export const K_CANDIDATES = [3e-4, 1e-3, 3e-3, 1e-2];
