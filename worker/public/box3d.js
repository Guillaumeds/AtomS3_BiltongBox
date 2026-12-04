// Biltong Box — procedural 3D model of the cabinet, redrawn from the scans as a clean, symmetrical piece
// of woodwork, plus live overlays: sensors, airflow particles, temperature/humidity field, heater glow.
// Units: metres. x = width (+ right, seen from the front), y = up, z = depth (+ toward the glass doors).

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// ---------- dimensions ----------
export const DIM = {
  W: 0.80, D: 0.38,           // carcass outside width / depth
  plinthH: 0.10, bodyTop: 0.86, slab: 0.032, over: 0.028,
  panel: 0.018, stile: 0.05,
  floorY: 0.128,              // inside floor surface
  trayY: 0.19, rodY: 0.74,
  box: { w: 0.48, h: 0.17, d: 0.30, t: 0.012 },
};
const { W, D } = DIM;
const topY = DIM.bodyTop + DIM.slab;

// Sensor positions (inside: front bottom right against the glass, middle, back top left; outside on the right flank).
export const SENSORS = {
  front: new THREE.Vector3(W / 2 - 0.09, 0.24, D / 2 - 0.05),
  mid: new THREE.Vector3(0, 0.48, 0),
  back: new THREE.Vector3(-W / 2 + 0.09, 0.76, -D / 2 + 0.05),
  out: new THREE.Vector3(W / 2 + 0.03, 0.55, 0),
};
const VENTS = [new THREE.Vector3(-W / 4, DIM.floorY, 0), new THREE.Vector3(W / 4, DIM.floorY, 0)];
const TOP_FANS = [new THREE.Vector3(-0.12, topY, 0.06), new THREE.Vector3(0.12, topY, 0.06), new THREE.Vector3(0, topY, -0.08)];
const BACK_FAN = new THREE.Vector3(0, 0.80, -D / 2);

// ---------- textures ----------
function woodTexture(base = [196, 118, 46], seed = 1, w = 512, h = 1024) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const img = g.createImageData(w, h);
  const waves = Array.from({ length: 6 }, () => [rnd() * 0.02 + 0.004, rnd() * 6.28, rnd() * 30 + 8]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let u = x / w * 70;
    for (const [f, p, a] of waves) u += Math.sin(y * f + p) * a / 40;
    const ring = Math.pow(0.5 + 0.5 * Math.sin(u * 3.1 + Math.sin(y * 0.01) * 2), 6);
    const fine = (Math.sin(x * 1.7 + y * 0.05) * 0.5 + 0.5) * 0.06;
    const k = 1 - ring * 0.14 - fine * 0.6 + (rnd() - 0.5) * 0.035;
    const i = (y * w + x) * 4;
    img.data[i] = base[0] * k; img.data[i + 1] = base[1] * k; img.data[i + 2] = base[2] * k * 0.95; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8; return t;
}
function latticeTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024;
  const g = c.getContext('2d'); g.clearRect(0, 0, 512, 1024);
  g.strokeStyle = '#3c3f44'; g.lineWidth = 7; g.lineCap = 'round';
  const step = 128;
  for (let k = -1024; k < 1536; k += step) {
    g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 512, 1024 * 1.0); g.stroke();
    g.beginPath(); g.moveTo(k + 512, 0); g.lineTo(k, 1024); g.stroke();
  }
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.5;   // highlight on the lead came
  for (let k = -1024; k < 1536; k += step) { g.beginPath(); g.moveTo(k - 2, 0); g.lineTo(k + 510, 1024); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---------- geometry helpers ----------
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
function rounded(w, h, d, r, m) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: r * 0.6, bevelSize: r * 0.6, bevelSegments: 4, curveSegments: 6 });
  g.translate(0, 0, -d / 2); return new THREE.Mesh(g, m);
}
// Moulding: a 2D profile (x out, y up) swept along a straight run of `len`, mitred at 45° both ends.
function moulding(profile, len, m) {
  const s = new THREE.Shape(profile.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: 12 });
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {          // mitre: shorten the inner side
    const x = pos.getX(i), z = pos.getZ(i);
    if (z < 1e-6) pos.setZ(i, -x); else pos.setZ(i, len + x);
  }
  g.translate(0, 0, -len / 2); g.computeVertexNormals();
  return new THREE.Mesh(g, m);
}
function ringAround(parent, profile, y, w, d, m) {
  // Profile local +x points outward. Right run: as built. Left run: turned 180°. Front run: turned -90°.
  const f = moulding(profile, w, m); f.rotation.y = -Math.PI / 2; f.position.set(0, y, d / 2); parent.add(f);
  const l = moulding(profile, d, m); l.rotation.y = Math.PI; l.position.set(-w / 2, y, 0); parent.add(l);
  const r = moulding(profile, d, m); r.position.set(w / 2, y, 0); parent.add(r);
  return [f, l, r];
}
// Scalloped apron: square feet at the ends, a symmetric ogee bottom edge with a small cusp each side
// and a drop at the centre (the profile is a function of |x|, so the two halves match exactly).
function apronShape(len, h) {
  const L = len / 2, foot = 0.075, n = 160;
  const yb = (x) => {
    const a = Math.abs(x);
    if (a >= L - foot) return 0;
    const u = a / (L - foot);
    let y = h * (0.46 - 0.12 * Math.exp(-(((u - 0.56) / 0.07) ** 2)) - 0.24 * Math.exp(-((u / 0.085) ** 2)));
    let s = Math.min(1, Math.max(0, (1 - u) / 0.14)); s = s * s * (3 - 2 * s);
    return y * s;
  };
  const s = new THREE.Shape();
  s.moveTo(-L, h); s.lineTo(L, h);
  for (let i = 0; i <= n; i++) { const x = L - (2 * L * i) / n; s.lineTo(x, yb(x)); }
  s.closePath();
  return s;
}

// ---------- the scene ----------
export function createBox(canvas, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.02, 30);
  camera.position.set(1.35, 1.05, 1.75);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.55, 0); controls.enableDamping = true; controls.minDistance = 0.6; controls.maxDistance = 4.5;
  controls.maxPolarAngle = Math.PI * 0.53; controls.autoRotate = true; controls.autoRotateSpeed = 0.35;
  canvas.addEventListener('pointerdown', () => { controls.autoRotate = false; });

  scene.add(new THREE.HemisphereLight(0x9fe8ff, 0x120a04, 0.5));
  const key = new THREE.DirectionalLight(0xfff1dc, 2.2); key.position.set(1.6, 2.6, 2.0); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.camera.left = -1; key.shadow.camera.right = 1; key.shadow.camera.top = 1.5; key.shadow.camera.bottom = -0.2;
  key.shadow.bias = -0.0004; scene.add(key);
  const rim = new THREE.DirectionalLight(0x3fe0ff, 1.6); rim.position.set(-2, 1.5, -2); scene.add(rim);

  // Floor: dark glossy disc with a holographic grid.
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 96), new THREE.MeshStandardMaterial({ color: 0x05090b, roughness: 0.35, metalness: 0.6 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const grid = new THREE.PolarGridHelper(2.2, 24, 12, 96, 0x1d6f66, 0x0d2e2b); grid.position.y = 0.001;
  grid.material.transparent = true; grid.material.opacity = 0.35; scene.add(grid);

  // ---- materials ----
  const woodTex = woodTexture([200, 118, 44], 7), woodTexEnd = woodTexture([178, 98, 34], 3, 256, 256);
  const wood = new THREE.MeshPhysicalMaterial({ map: woodTex, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.28, sheen: 0.2 });
  const woodDark = new THREE.MeshPhysicalMaterial({ map: woodTexEnd, roughness: 0.55, color: 0xd7a07a });
  const ply = new THREE.MeshStandardMaterial({ map: woodTexture([190, 150, 98], 11, 256, 512), roughness: 0.8 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xb08a3e, metalness: 1, roughness: 0.28 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xd9dde2, metalness: 1, roughness: 0.18 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1a1d22, metalness: 0.6, roughness: 0.4 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xcfe9ff, roughness: 0.05, transmission: 0.92, thickness: 0.004, ior: 1.5, transparent: true, opacity: 0.35 });
  const lattice = new THREE.MeshStandardMaterial({ map: latticeTexture(), transparent: true, metalness: 0.7, roughness: 0.4, alphaTest: 0.05 });
  const padMat = new THREE.MeshStandardMaterial({ color: 0x2b1a14, roughness: 0.6, emissive: 0xff5a1a, emissiveIntensity: 0 });
  const meat = new THREE.MeshStandardMaterial({ color: 0x5a1610, roughness: 0.55, metalness: 0.05 });
  const fanMat = new THREE.MeshStandardMaterial({ color: 0xf2f4f6, roughness: 0.5 });
  const woods = [wood, woodDark, ply];

  const root = new THREE.Group(); scene.add(root);
  const cab = new THREE.Group(); root.add(cab);
  const shadow = (o) => { o.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; };

  // ---- plinth: hollow, scalloped aprons on all four sides, brass-ringed round vent front centre ----
  const P = DIM.plinthH, pt = 0.02, PW = W + 0.024, PD = D + 0.012;
  const apronF = new THREE.ExtrudeGeometry(apronShape(PW, P), { depth: pt, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 3, curveSegments: 24 });
  const front = new THREE.Mesh(apronF, wood); front.position.set(0, 0, PD / 2 - pt); cab.add(front);
  const back = new THREE.Mesh(apronF, wood); back.position.set(0, 0, -PD / 2); cab.add(back);
  const apronS = new THREE.ExtrudeGeometry(apronShape(PD, P), { depth: pt, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 3, curveSegments: 24 });
  for (const sx of [-1, 1]) { const s = new THREE.Mesh(apronS, wood); s.rotation.y = Math.PI / 2; s.position.set(sx * (PW / 2) - (sx > 0 ? pt : 0), 0, 0); cab.add(s); }
  // plinth cap moulding (thumbnail edge)
  ringAround(cab, [[0, 0], [0.012, 0], [0.016, 0.006], [0.014, 0.012], [0.006, 0.016], [0, 0.016]], P - 0.004, PW, PD, wood);
  const vent = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 16, 48), brass); vent.position.set(0, P * 0.62, PD / 2 + 0.002); cab.add(vent);
  const ventHole = new THREE.Mesh(new THREE.CircleGeometry(0.015, 32), new THREE.MeshBasicMaterial({ color: 0x050505 })); ventHole.position.set(0, P * 0.62, PD / 2 + 0.001); cab.add(ventHole);

  // ---- carcass ----
  const bodyH = DIM.bodyTop - P, cy = P + bodyH / 2, t = DIM.panel;
  for (const sx of [-1, 1]) { const s = box(t, bodyH, D, wood); s.position.set(sx * (W / 2 - t / 2), cy, 0); cab.add(s); }
  const backP = box(W - 2 * t, bodyH, 0.008, woodDark); backP.position.set(0, cy, -D / 2 + 0.004); cab.add(backP);
  const floorP = box(W - 2 * t, t, D - 0.02, woodDark); floorP.position.set(0, P + t / 2 + 0.01, 0); cab.add(floorP);
  // face frame
  const st = DIM.stile, ff = 0.022;
  for (const sx of [-1, 1]) { const s = rounded(st, bodyH, ff, 0.004, wood); s.position.set(sx * (W / 2 - st / 2), cy, D / 2 - ff / 2 + 0.006); cab.add(s); }
  const rail = rounded(W - 2 * st, 0.03, ff, 0.004, wood); rail.position.set(0, P + 0.015, D / 2 - ff / 2 + 0.006); cab.add(rail);
  const railT = rounded(W - 2 * st, 0.045, ff, 0.004, wood); railT.position.set(0, DIM.bodyTop - 0.0225, D / 2 - ff / 2 + 0.006); cab.add(railT);
  // fluted pilasters on the face-frame stiles
  for (const sx of [-1, 1]) for (const k of [-1, 0, 1]) {
    const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, bodyH - 0.14, 8), woodDark);
    fl.position.set(sx * (W / 2 - st / 2) + k * 0.011, cy, D / 2 + 0.017); cab.add(fl);
  }

  // ---- top: slab with ogee edge, cove moulding + dentil frieze below ----
  const slab = rounded(W + 2 * DIM.over, DIM.slab, D + DIM.over, 0.008, wood);
  slab.position.set(0, DIM.bodyTop + DIM.slab / 2, DIM.over / 2); cab.add(slab);
  const cove = [[0, 0], [0.002, 0], [0.004, 0.008], [0.009, 0.014], [0.016, 0.018], [0.022, 0.02], [0.022, 0.024], [0, 0.024]];
  ringAround(cab, cove, DIM.bodyTop - 0.024, W, D, wood);
  const dent = new THREE.Group();
  const nDent = 31, dw = (W - 0.04) / nDent;
  for (let i = 0; i < nDent; i++) { const b = box(dw * 0.55, 0.012, 0.008, wood); b.position.set(-W / 2 + 0.02 + dw * (i + 0.5), DIM.bodyTop - 0.036, D / 2 + 0.008); dent.add(b); }
  cab.add(dent);

  // ---- doors: framed, leaded diamond glass, brass trefoil handles ----
  const doorH = bodyH - 0.085, doorY = P + 0.035 + doorH / 2, doorW = (W - 2 * st) / 2 - 0.002, dt = 0.02, frame = 0.055;
  const doors = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    const hx = side * (W / 2 - st);           // hinge on the outer edge
    pivot.position.set(hx, doorY, D / 2 + 0.012); cab.add(pivot);
    const d = new THREE.Group(); d.position.x = -side * doorW / 2; pivot.add(d);
    const stileL = rounded(frame, doorH, dt, 0.005, wood); stileL.position.x = -doorW / 2 + frame / 2; d.add(stileL);
    const stileR = rounded(frame, doorH, dt, 0.005, wood); stileR.position.x = doorW / 2 - frame / 2; d.add(stileR);
    const top = rounded(doorW - 2 * frame, frame, dt, 0.005, wood); top.position.y = doorH / 2 - frame / 2; d.add(top);
    const bot = rounded(doorW - 2 * frame, frame * 1.2, dt, 0.005, wood); bot.position.y = -doorH / 2 + frame * 0.6; d.add(bot);
    // arched top on the glass opening (matching pair)
    const arch = new THREE.Shape(); const aw = (doorW - 2 * frame) / 2, ah = 0.03;
    arch.moveTo(-aw, 0); arch.lineTo(-aw, ah); arch.lineTo(aw, ah); arch.lineTo(aw, 0); arch.quadraticCurveTo(0, ah * 1.4, -aw, 0);
    const archM = new THREE.Mesh(new THREE.ExtrudeGeometry(arch, { depth: dt, bevelEnabled: false }), wood);
    archM.position.set(0, doorH / 2 - frame - ah, -dt / 2); d.add(archM);
    const gw = doorW - 2 * frame, gh = doorH - frame * 2.2;
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), glass); gl.position.set(0, -frame * 0.1, -0.002); d.add(gl);
    const lt = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), lattice); lt.position.set(0, -frame * 0.1, 0.0); d.add(lt);
    // handle: backplate with lobed ends + drop pull
    const bp = new THREE.Shape(); const L = 0.055;
    bp.moveTo(-0.006, -L); bp.absarc(0, -L, 0.009, Math.PI, 0, false); bp.lineTo(0.006, L); bp.absarc(0, L, 0.009, 0, Math.PI, false); bp.closePath();
    const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(bp, { depth: 0.003, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 2 }), brass);
    const hxIn = side * (-doorW / 2 + frame / 2); plate.position.set(hxIn, 0.02, dt / 2); d.add(plate);
    const pull = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.05, 6, 12), brass); pull.position.set(hxIn, 0.01, dt / 2 + 0.012); d.add(pull);
    for (const yy of [doorH / 2 - 0.08, -doorH / 2 + 0.08]) { const h = box(0.008, 0.05, 0.012, brass); h.position.set(side * doorW / 2, yy, 0); d.add(h); }
    doors.push({ pivot, side, open: 0, target: 0 });
  }

  // ---- inside: shelf cleats, rods, biltong, trays, heater pads, floor vents ----
  const inner = new THREE.Group(); cab.add(inner);
  for (const sx of [-1, 1]) { const c = box(0.02, 0.025, D - 0.04, woodDark); c.position.set(sx * (W / 2 - t - 0.01), DIM.rodY - 0.02, 0); inner.add(c); }
  const rodZ = [-0.12, -0.04, 0.04, 0.12];
  const strips = [];
  let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const z of rodZ) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, W - 2 * t - 0.01, 20), steel);
    rod.rotation.z = Math.PI / 2; rod.position.set(0, DIM.rodY, z); inner.add(rod);
    for (let i = 0; i < 9; i++) {
      const x = -W / 2 + 0.07 + i * ((W - 0.14) / 8) + (rnd() - 0.5) * 0.01;
      const len = 0.22 + rnd() * 0.12, wd = 0.035 + rnd() * 0.015;
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0015, 8, 16, Math.PI * 1.4), steel);
      hook.position.set(x, DIM.rodY - 0.008, z); hook.rotation.z = Math.PI * 0.8; inner.add(hook);
      const g = new THREE.BoxGeometry(wd, len, 0.012, 2, 8, 1);
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) {          // taper + slight twist: cut strips, not boxes
        const y = p.getY(k) / len + 0.5;
        p.setX(k, p.getX(k) * (0.75 + 0.35 * y));
        p.setZ(k, p.getZ(k) * (0.7 + 0.3 * Math.sin(y * 3)) + Math.sin(y * 4 + i) * 0.004);
      }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, meat); m.position.set(x, DIM.rodY - 0.02 - len / 2, z); m.rotation.y = (rnd() - 0.5) * 0.5;
      inner.add(m); strips.push(m);
    }
  }
  const pads = [];
  for (const sx of [-1, 1]) {
    const tw = (W - 2 * t) / 2 - 0.02, td = D - 0.06;
    const tray = new THREE.Group(); tray.position.set(sx * ((W - 2 * t) / 4), DIM.trayY, 0); inner.add(tray);
    const base = box(tw, 0.002, td, steel); tray.add(base);
    for (const [w2, d2, x2, z2] of [[tw, 0.002, 0, td / 2], [tw, 0.002, 0, -td / 2], [0.002, td, tw / 2, 0], [0.002, td, -tw / 2, 0]]) {
      const lip = box(w2 || 0.002, 0.018, d2 || 0.002, steel); lip.position.set(x2, 0.009, z2); tray.add(lip);
    }
    for (const fx of [-1, 1]) for (const fz of [-1, 1]) { const f = box(0.01, DIM.trayY - DIM.floorY, 0.01, steel); f.position.set(fx * (tw / 2 - 0.02), -(DIM.trayY - DIM.floorY) / 2, fz * (td / 2 - 0.02)); tray.add(f); }
    // heater pads: 3 × 2 grid, evenly spread
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const pd = rounded(0.07, 0.07, 0.003, 0.006, padMat); pd.rotation.x = -Math.PI / 2;
      pd.position.set((i - 1) * tw / 3, 0.004, (j - 0.5) * td / 2); tray.add(pd); pads.push(pd);
    }
  }
  const ventMeshes = [];
  for (const v of VENTS) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.052, 0.06, 48), darkMetal); ring.rotation.x = -Math.PI / 2; ring.position.copy(v).y += 0.001; inner.add(ring);
    const grill = new THREE.Mesh(new THREE.CircleGeometry(0.052, 48), new THREE.MeshStandardMaterial({ color: 0x0c0f12, metalness: 0.5, roughness: 0.5, emissive: 0x00c8ff, emissiveIntensity: 0.2 }));
    grill.rotation.x = -Math.PI / 2; grill.position.copy(v).y += 0.0012; inner.add(grill); ventMeshes.push(grill);
  }

  // ---- fans ----
  function fan(size, mat) {
    const g = new THREE.Group();
    const fs = new THREE.Shape(); const h = size / 2, r = size * 0.08;
    fs.moveTo(-h + r, -h); fs.lineTo(h - r, -h); fs.quadraticCurveTo(h, -h, h, -h + r); fs.lineTo(h, h - r); fs.quadraticCurveTo(h, h, h - r, h);
    fs.lineTo(-h + r, h); fs.quadraticCurveTo(-h, h, -h, h - r); fs.lineTo(-h, -h + r); fs.quadraticCurveTo(-h, -h, -h + r, -h);
    const hp = new THREE.Path(); hp.absarc(0, 0, size * 0.46, 0, Math.PI * 2, true); fs.holes.push(hp);
    const fg = new THREE.ExtrudeGeometry(fs, { depth: size * 0.21, bevelEnabled: false, curveSegments: 32 }); fg.translate(0, 0, -size * 0.105);
    g.add(new THREE.Mesh(fg, mat));
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.46, size * 0.46, size * 0.2, 40, 1, true), darkMetal);
    hole.rotation.x = Math.PI / 2; g.add(hole);
    const rotor = new THREE.Group(); g.add(rotor);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.16, size * 0.16, size * 0.18, 24), mat); hub.rotation.x = Math.PI / 2; rotor.add(hub);
    for (let i = 0; i < 9; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(size * 0.28, size * 0.012, size * 0.12), mat);
      b.position.x = size * 0.3; const piv = new THREE.Group(); piv.rotation.z = (i / 9) * Math.PI * 2; b.rotation.x = 0.5; piv.add(b); rotor.add(piv);
    }
    g.userData.rotor = rotor; return g;
  }

  // ---- top box (plywood), three 120 mm fans on its floor, electronics; 40 mm fan on the back panel ----
  const B = DIM.box, tb = new THREE.Group(); tb.position.set(0, topY, 0); root.add(tb);
  const wallsT = B.t;
  const tbFloor = box(B.w, wallsT, B.d, ply); tbFloor.position.y = wallsT / 2; tb.add(tbFloor);
  for (const [w2, d2, x2, z2] of [[B.w, wallsT, 0, B.d / 2 - wallsT / 2], [B.w, wallsT, 0, -B.d / 2 + wallsT / 2], [wallsT, B.d, B.w / 2 - wallsT / 2, 0], [wallsT, B.d, -B.w / 2 + wallsT / 2, 0]]) {
    const wv = box(w2, B.h, d2, ply); wv.position.set(x2, B.h / 2, z2); tb.add(wv);
  }
  const exhaust = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.004, 12, 40), darkMetal); exhaust.position.set(-0.06, B.h * 0.6, -B.d / 2 - 0.001); tb.add(exhaust);
  const lidPivot = new THREE.Group(); lidPivot.position.set(0, B.h, -B.d / 2); tb.add(lidPivot);
  const lid = box(B.w + 0.006, wallsT, B.d + 0.006, ply); lid.position.set(0, wallsT / 2, B.d / 2); lidPivot.add(lid);
  const lidState = { open: 0, target: 0 };
  const fans2 = [];
  for (const p of TOP_FANS) {
    const f = fan(0.12, fanMat); f.rotation.x = -Math.PI / 2; f.position.set(p.x, wallsT + 0.013, p.z); tb.add(f); fans2.push(f);
  }
  const fan1 = fan(0.04, new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.5 }));
  fan1.position.set(BACK_FAN.x, BACK_FAN.y, -D / 2 - 0.006); cab.add(fan1);
  // electronics: AtomS3 + base, 4Relay, PCA9548 mux, Grove hub, 12 V PSU, cable runs
  const elec = new THREE.Group(); tb.add(elec);
  const atom = rounded(0.024, 0.024, 0.014, 0.003, new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.4 }));
  atom.position.set(0.17, 0.05, -0.1); elec.add(atom);
  const atomLed = new THREE.Mesh(new THREE.CircleGeometry(0.004, 16), new THREE.MeshBasicMaterial({ color: 0x40ff9a })); atomLed.position.set(0.17, 0.05, -0.092); elec.add(atomLed);
  const base = box(0.03, 0.03, 0.012, new THREE.MeshStandardMaterial({ color: 0xe8e8e8 })); base.position.set(0.17, 0.05, -0.108); elec.add(base);
  const relay = box(0.08, 0.012, 0.03, new THREE.MeshStandardMaterial({ color: 0x1e64c8, roughness: 0.5 })); relay.position.set(0.17, 0.02, 0.06); elec.add(relay);
  const relayLeds = [];
  for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.002, 0.004), new THREE.MeshBasicMaterial({ color: 0x331111 })); l.position.set(0.14 + i * 0.02, 0.027, 0.07); elec.add(l); relayLeds.push(l); }
  const mux = box(0.035, 0.006, 0.025, new THREE.MeshStandardMaterial({ color: 0x0b6b3a })); mux.position.set(-0.19, 0.016, -0.1); elec.add(mux);
  const psu = box(0.06, 0.035, 0.11, new THREE.MeshStandardMaterial({ color: 0x9aa1a8, metalness: 0.8, roughness: 0.35 })); psu.position.set(-0.19, 0.03, 0.06); elec.add(psu);
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.6 });
  const cable = (pts, r = 0.0025, m = cableMat) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))); elec.add(new THREE.Mesh(new THREE.TubeGeometry(c, 40, r, 6), m)); };
  cable([[0.17, 0.04, -0.1], [0.1, 0.03, -0.11], [-0.1, 0.03, -0.12], [-0.19, 0.02, -0.1]], 0.002, new THREE.MeshStandardMaterial({ color: 0xff3d6e }));
  cable([[0.17, 0.04, -0.1], [0.2, 0.03, -0.02], [0.17, 0.02, 0.06]], 0.002, new THREE.MeshStandardMaterial({ color: 0xffc93d }));
  cable([[-0.19, 0.03, 0.06], [-0.05, 0.02, 0.13], [0.15, 0.02, 0.12], [0.17, 0.02, 0.06]]);
  cable([[-0.19, 0.02, -0.1], [-0.22, 0.012, -0.13], [-0.22, -0.02, -0.13]], 0.0015, new THREE.MeshStandardMaterial({ color: 0x3dd4ff }));

  // ---- sensors: glowing nodes + leader lines ----
  const sensorNodes = {};
  for (const [k, p] of Object.entries(SENSORS)) {
    const g = new THREE.Group(); g.position.copy(p); root.add(g);
    const body = rounded(0.02, 0.012, 0.006, 0.002, new THREE.MeshStandardMaterial({ color: 0x0f2a24, roughness: 0.4 })); g.add(body);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.007, 16, 12), new THREE.MeshBasicMaterial({ color: 0x3fe0b8 })); core.position.z = 0.006; g.add(core);
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.014, 0.017, 40), new THREE.MeshBasicMaterial({ color: 0x3fe0b8, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    g.add(halo); halo.lookAt(camera.position);
    sensorNodes[k] = { g, core, halo };
  }

  // ---- temperature / humidity field: three horizontal slices, colour by inverse-distance weighting ----
  const fieldUniforms = {
    sp: { value: [SENSORS.front, SENSORS.mid, SENSORS.back].map((v) => v.clone()) },
    sv: { value: new THREE.Vector3(0.5, 0.5, 0.5) },
    uTime: { value: 0 }, uMode: { value: 0 }, uOpacity: { value: 0.42 },
  };
  const fieldMat = new THREE.ShaderMaterial({
    uniforms: fieldUniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `
      uniform vec3 sp[3]; uniform vec3 sv; uniform float uTime, uMode, uOpacity; varying vec3 vW;
      vec3 ramp(float x){ x=clamp(x,0.,1.);
        vec3 a=vec3(.05,.35,1.), b=vec3(0.,.95,.85), c=vec3(1.,.78,.2), d=vec3(1.,.25,.12);
        return x<.33?mix(a,b,x/.33):x<.66?mix(b,c,(x-.33)/.33):mix(c,d,(x-.66)/.34); }
      void main(){
        float ws=0., v=0.;
        for(int i=0;i<3;i++){ float d=distance(vW,sp[i])+.02; float w=1./(d*d*d); ws+=w; v+=w*sv[i]; }
        v/=ws;
        vec3 col = uMode<.5 ? ramp(v) : mix(vec3(.9,.6,.2), vec3(.1,.5,1.), clamp(v,0.,1.));
        float lines = smoothstep(.0,.02,abs(fract(v*12.-uTime*.05)-.5)-.44);
        float edge = 1.;
        gl_FragColor = vec4(col*(.6+.6*lines), uOpacity*(.55+.45*lines)*edge);
      }`,
  });
  const field = new THREE.Group(); root.add(field);
  for (const y of [0.28, 0.5, 0.72]) {
    const sl = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.06, D - 0.06), fieldMat); sl.rotation.x = -Math.PI / 2; sl.position.y = y; field.add(sl);
  }
  // vertical slice through the middle, front to back, so the up/down gradient reads too
  const vs = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.06, DIM.bodyTop - DIM.floorY - 0.05), fieldMat); vs.position.set(0, (DIM.bodyTop + DIM.floorY) / 2, 0); field.add(vs);
  field.visible = false;

  // ---- state ----
  const state = {
    t: { front: null, mid: null, back: null, out: null }, h: { front: null, mid: null, back: null, out: null },
    fan1: 0, fan2: 0, rpm1: 0, rpm2: 0, flow1: 0, flow2: 0, heater: false, humid: false, tLo: 15, tHi: 30,
    holo: false, airflow: true, fieldMode: -1,
  };
  // ---- airflow particles: up from the floor vents, out through the fans ----
  const N = 1600;
  const pGeo = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), life = new Float32Array(N), tgt = new Uint8Array(N);
  pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const pts = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.012, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  root.add(pts);
  const outlets = [...TOP_FANS.map((p) => p.clone().setY(DIM.bodyTop)), BACK_FAN.clone().setZ(-D / 2 + 0.02)];
  function spawn(i) {
    const v = VENTS[i % 2], a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 0.05;
    pos[i * 3] = v.x + Math.cos(a) * r; pos[i * 3 + 1] = v.y + Math.random() * 0.02; pos[i * 3 + 2] = v.z + Math.sin(a) * r;
    life[i] = 0; tgt[i] = state.fan2 > 0 ? (Math.random() < share1() ? 3 : Math.floor(Math.random() * 3)) : 3;
  }
  const share1 = () => { const f1 = state.flow1, f2 = state.flow2; return f1 + f2 > 0 ? f1 / (f1 + f2) : 1; };
  for (let i = 0; i < N; i++) { spawn(i); pos[i * 3 + 1] += Math.random() * (DIM.bodyTop - DIM.floorY); life[i] = Math.random(); }

  // ---- holographic mode: wood turns to glass with glowing edges ----
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x3fe0b8, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  const edges = new THREE.Group(); root.add(edges);
  function buildEdges() {
    edges.clear();
    root.updateMatrixWorld(true);
    for (const grp of [cab, tb]) grp.traverse((m) => {
      if (!m.isMesh || !woods.includes(m.material)) return;
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 30), edgeMat);
      e.matrixAutoUpdate = false; e.userData.src = m; edges.add(e);
    });
  }
  buildEdges();
  edges.visible = false;
  const woodBase = woods.map((m) => ({ m, color: m.color.clone() }));

  // ---- composer / bloom ----
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.45, 0.45, 0.9); composer.addPass(bloom);
  composer.addPass(new OutputPass());
  shadow(cab); shadow(tb);

  const labels = opts.labels || {};

  function resize() {
    const r = canvas.getBoundingClientRect();
    renderer.setSize(r.width, r.height, false); composer.setSize(r.width, r.height);
    camera.aspect = r.width / Math.max(1, r.height);
    camera.position.multiplyScalar(1); camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas); resize();

  const colTmp = new THREE.Color();
  const tColor = (v) => {
    if (v == null) return colTmp.set(0x4a5a58);
    const x = Math.max(0, Math.min(1, (v - state.tLo + 4) / (state.tHi - state.tLo + 8)));
    return x < 0.5 ? colTmp.setRGB(0.05 + x * 0.1, 0.35 + x * 1.2, 1 - x * 0.3) : colTmp.setRGB((x - 0.5) * 2, 0.95 - (x - 0.5) * 1.2, 0.7 - (x - 0.5) * 1.1);
  };
  const tmpV = new THREE.Vector3();
  function idwT(x, y, z) {
    let ws = 0, v = 0;
    for (const k of ['front', 'mid', 'back']) {
      const val = state.t[k]; if (val == null) continue;
      const d = SENSORS[k].distanceTo(tmpV.set(x, y, z)) + 0.02, w = 1 / (d * d * d); ws += w; v += w * val;
    }
    return ws ? v / ws : null;
  }

  const clock = new THREE.Clock();
  let raf = 0, visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) loop(); }).observe(canvas);
  function loop() {
    raf = 0; if (!visible) return;
    const dt = Math.min(0.05, clock.getDelta()), time = clock.elapsedTime;
    controls.update();
    // doors and lid ease
    for (const d of doors) { d.open += (d.target - d.open) * Math.min(1, dt * 3); d.pivot.rotation.y = d.side * d.open * 1.75; }
    lidState.open += (lidState.target - lidState.open) * Math.min(1, dt * 3); lidPivot.rotation.x = -lidState.open * 1.9;
    // fans spin from measured rpm (scaled down so the eye can follow)
    const spin1 = (state.rpm1 || state.fan1 * 60) / 60 * 0.08, spin2 = (state.rpm2 || state.fan2 * 18) / 60 * 0.12;
    for (const f of fans2) f.userData.rotor.rotation.z += spin2 * dt * 6.28;
    fan1.userData.rotor.rotation.z -= spin1 * dt * 6.28;
    // heater glow
    const glow = state.heater ? 0.35 + Math.sin(time * 2.4) * 0.12 : 0;
    padMat.emissiveIntensity += (glow - padMat.emissiveIntensity) * Math.min(1, dt * 2);
    for (const v of ventMeshes) v.material.emissiveIntensity = 0.15 + Math.min(1, (state.flow1 + state.flow2) / 80) * (0.5 + 0.3 * Math.sin(time * 4));
    relayLeds[0].material.color.set(state.heater ? 0xff2a2a : 0x331111);
    // particles
    pts.visible = state.airflow;
    if (state.airflow) {
      const flow = state.flow1 + state.flow2, speed = 0.05 + Math.min(1.5, flow / 60) * 0.35;
      for (let i = 0; i < N; i++) {
        const ix = i * 3; let x = pos[ix], y = pos[ix + 1], z = pos[ix + 2];
        const o = outlets[tgt[i]];
        const h = (y - DIM.floorY) / (o.y - DIM.floorY);
        // rise, drift toward the outlet more strongly near the top, a little swirl around the meat
        const pull = Math.pow(Math.max(0, h), 2.2) * 2.4;
        let vx = (o.x - x) * pull + Math.sin(time * 1.3 + i) * 0.03, vz = (o.z - z) * pull + Math.cos(time * 1.1 + i * 0.7) * 0.03;
        let vy = 1;
        if (state.heater && y < DIM.trayY + 0.1) vy += 0.6;           // warm air lifts off the trays
        x += vx * speed * dt; y += vy * speed * dt; z += vz * speed * dt;
        x = Math.max(-W / 2 + 0.03, Math.min(W / 2 - 0.03, x)); z = Math.max(-D / 2 + 0.02, Math.min(D / 2 - 0.03, z));
        pos[ix] = x; pos[ix + 1] = y; pos[ix + 2] = z; life[i] += dt;
        if (y > o.y - 0.01 || (tgt[i] === 3 && Math.abs(z - o.z) < 0.02 && y > o.y - 0.03) || life[i] > 14) spawn(i);
        const c = tColor(idwT(x, y, z)); const fade = Math.min(1, life[i] * 2);
        col[ix] = c.r * fade; col[ix + 1] = c.g * fade; col[ix + 2] = c.b * fade;
      }
      pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
    }
    // field
    fieldUniforms.uTime.value = time;
    // holo edges follow their meshes (doors and lid move)
    if (edges.visible) for (const e of edges.children) { e.userData.src.updateWorldMatrix(true, false); e.matrix.copy(e.userData.src.matrixWorld); }
    // sensors pulse, halos face the camera, HTML labels follow
    const rect = canvas.getBoundingClientRect();
    for (const [k, n] of Object.entries(sensorNodes)) {
      const c = tColor(state.t[k]); n.core.material.color.copy(c); n.halo.material.color.copy(c);
      const s = 1 + 0.25 * Math.sin(time * 3 + k.length); n.halo.scale.setScalar(s); n.halo.material.opacity = 0.9 - (s - 1) * 2;
      n.halo.lookAt(camera.position);
      const el = labels[k];
      if (el) {
        n.g.getWorldPosition(tmpV); tmpV.project(camera);
        const behind = tmpV.z > 1;
        el.style.transform = `translate(${((tmpV.x + 1) / 2) * rect.width}px, ${((1 - tmpV.y) / 2) * rect.height}px)`;
        el.style.opacity = behind ? 0 : 1;
      }
    }
    composer.render();
    raf = requestAnimationFrame(loop);
  }
  loop();

  // ---- API ----
  return {
    update(s) {
      Object.assign(state, s);
      if (s.t) {
        const lo = state.tLo, hi = state.tHi;
        const n = (v) => (v == null ? 0.5 : (v - lo + 4) / (hi - lo + 8));
        const nh = (v) => (v == null ? 0.5 : v / 100);
        const f = state.fieldMode === 1 ? nh : n, src = state.fieldMode === 1 ? state.h : state.t;
        fieldUniforms.sv.value.set(f(src.front), f(src.mid), f(src.back));
      }
    },
    setDoors(open) { for (const d of doors) d.target = open ? 1 : 0; },
    setLid(open) { lidState.target = open ? 1 : 0; },
    setHolo(on) {
      state.holo = on; edges.visible = on;
      for (const { m, color } of woodBase) {
        m.transparent = on; m.opacity = on ? 0.13 : 1; m.depthWrite = !on;
        m.color.copy(on ? new THREE.Color(0x7fffe0) : color); m.needsUpdate = true;
      }
      glass.opacity = on ? 0.08 : 0.35;
      bloom.strength = on ? 0.9 : 0.55;
    },
    setAirflow(on) { state.airflow = on; },
    setField(mode) {  // -1 off, 0 temperature, 1 humidity
      state.fieldMode = mode; field.visible = mode >= 0; fieldUniforms.uMode.value = mode; this.update({ t: state.t });
    },
    focus(what) {
      const views = {
        front: [[0, 0.62, 1.9], [0, 0.5, 0]], inside: [[0.55, 0.65, 0.95], [0, 0.45, 0]],
        top: [[0.35, 1.75, 0.55], [0, topY, 0]], back: [[-1.2, 1.1, -1.4], [0, 0.6, 0]], hero: [[1.35, 1.05, 1.75], [0, 0.55, 0]],
      };
      const v = views[what]; if (!v) return;
      controls.autoRotate = false;
      const from = camera.position.clone(), to = new THREE.Vector3(...v[0]), tf = controls.target.clone(), tt = new THREE.Vector3(...v[1]);
      const t0 = performance.now();
      const step = () => {
        const k = Math.min(1, (performance.now() - t0) / 1100), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        camera.position.lerpVectors(from, to, e); controls.target.lerpVectors(tf, tt, e);
        if (k < 1) requestAnimationFrame(step);
      };
      step();
    },
    idwT,
  };
}
