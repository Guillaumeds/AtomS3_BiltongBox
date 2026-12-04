// Biltong Box — procedural 3D model of the cabinet, redrawn from the scans as a clean, symmetrical piece
// of woodwork, plus live overlays: sensors, airflow particles, temperature/humidity field.
// Units: metres. x = width (+ right, seen from the front), y = up, z = depth (+ toward the glass doors).

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GEO } from './flow.js';

// ---------- dimensions ----------
export const DIM = {
  W: 0.80, D: 0.38,           // carcass outside width / depth
  plinthH: 0.10, bodyTop: 0.86, slab: 0.032, over: 0.028,
  panel: 0.018, stile: 0.05,
  floorY: 0.128,              // inside floor surface
  trayY: GEO.trayY,
  box: { w: 0.48, h: 0.17, d: 0.30, t: 0.012 },
};
const { W, D } = DIM;
const topY = DIM.bodyTop + DIM.slab;

// Sensor positions. Front: centre of the bottom-right quadrant (seen from the front), on the inside of the
// glass. Middle: centre of the chamber. Back: centre of the top-left quadrant, against the back panel.
const QX = (GEO.x1 - GEO.x0) / 4, QLO = GEO.y0 + (GEO.y1 - GEO.y0) / 4, QHI = GEO.y0 + 3 * (GEO.y1 - GEO.y0) / 4;
export const SENSORS = {
  front: new THREE.Vector3(GEO.x1 - QX, QLO, GEO.z1 - 0.012),
  mid: new THREE.Vector3(0, (GEO.y0 + GEO.y1) / 2, (GEO.z0 + GEO.z1) / 2),
  back: new THREE.Vector3(GEO.x0 + QX, QHI, GEO.z0 + 0.015),
  out: new THREE.Vector3(W / 2 + 0.03, 0.55, 0),
};
const VENTS = GEO.holes.map(([x, z]) => new THREE.Vector3(x, DIM.floorY, z));
// The three 120 mm fans sit in the top box over holes in the cabinet top; the 40 mm fan is in the back
// panel, inside the 40 mm plenum between the board and the cabinet top.
const TOP_FANS = [new THREE.Vector3(-0.12, topY, 0.06), new THREE.Vector3(0.12, topY, 0.06), new THREE.Vector3(0, topY, -0.08)];
const BACK_FAN = new THREE.Vector3(0, (GEO.plenum.y0 + GEO.plenum.y1) / 2, -D / 2);

// ---------- textures ----------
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
  const floorGrid = new THREE.PolarGridHelper(2.2, 24, 12, 96, 0x1d6f66, 0x0d2e2b); floorGrid.position.y = 0.001;
  floorGrid.material.transparent = true; floorGrid.material.opacity = 0.35; scene.add(floorGrid);

  // ---- materials ----
  // Wood: photo textures cut from the scans of this cabinet (honey oak) and its top box (plywood), made
  // tileable, with fine pores and straight grain restored and a matching normal map (tools/wood_textures.py).
  // UVs are laid out at real size with the grain along each board's length (woodUV below).
  const texLoader = new THREE.TextureLoader();
  const loadTex = (url, srgb) => {
    const t = texLoader.load(url); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const oakMap = loadTex('tex/oak.jpg', true), oakN = loadTex('tex/oak_n.jpg'), plyMap = loadTex('tex/ply.jpg', true), plyN = loadTex('tex/ply_n.jpg');
  // lacquered oak: satin lacquer coat over the wood
  const wood = new THREE.MeshPhysicalMaterial({ map: oakMap, normalMap: oakN, normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.5,
    clearcoat: 0.55, clearcoatRoughness: 0.22, color: 0xf2e6dc });
  const woodDark = new THREE.MeshPhysicalMaterial({ map: oakMap, normalMap: oakN, normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.62, color: 0xb98d6e });
  const ply = new THREE.MeshStandardMaterial({ map: plyMap, normalMap: plyN, normalScale: new THREE.Vector2(0.25, 0.25), roughness: 0.78 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xb08a3e, metalness: 1, roughness: 0.28 });
  const brushed = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d');
    g.fillStyle = '#b8bcc0'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) {               // long fine scratches along one direction
      const y = Math.random() * 512, l = 60 + Math.random() * 400, x = Math.random() * 512, v = 150 + Math.random() * 90;
      g.strokeStyle = `rgba(${v},${v + 3},${v + 6},${0.08 + Math.random() * 0.18})`; g.lineWidth = Math.random() < 0.9 ? 0.6 : 1.2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (Math.random() - 0.5) * 0.8); g.stroke();
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.anisotropy = 8; return t;
  })();
  const steel = new THREE.MeshPhysicalMaterial({
    color: 0xe6e9ec, metalness: 0.82, roughness: 0.42, roughnessMap: brushed, map: brushed,
    anisotropy: 0.6, anisotropyRotation: 0, envMapIntensity: 1.6,
  });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1a1d22, metalness: 0.6, roughness: 0.4 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xcfe9ff, roughness: 0.05, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.16, depthWrite: false });
  const lattice = new THREE.MeshStandardMaterial({ map: latticeTexture(), transparent: true, metalness: 0.7, roughness: 0.4, alphaTest: 0.3 });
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

  // ---- inside: floor vents, stainless trays, three hanging bars, board with outlet holes ----
  const inner = new THREE.Group(); cab.add(inner);
  // three bars across the width at mid height, resting on cleats (round bars catch more highlight: tone them down)
  const barSteel = steel.clone(); barSteel.envMapIntensity = 0.7; barSteel.roughness = 0.45; barSteel.color.set(0xc4c8cc);
  for (const sx of [-1, 1]) { const c = box(0.016, 0.022, D - 0.05, woodDark); c.position.set(sx * (W / 2 - t - 0.008), GEO.barY - 0.018, -0.01); inner.add(c); }
  for (const z of GEO.barZ) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(GEO.barR, GEO.barR, W - 2 * t - 0.004, 24), barSteel);
    bar.rotation.z = Math.PI / 2; bar.position.set(0, GEO.barY, z); inner.add(bar);
  }
  // Stainless baking trays (polished, rounded corners, sloped sides, rolled rim), each standing on four
  // 30 × 30 × 30 mm wooden blocks, centred over the inlet holes.
  const trayMat = new THREE.MeshStandardMaterial({ color: 0xc9cdd1, metalness: 0.9, roughness: 0.55, envMapIntensity: 0.9, side: THREE.DoubleSide });
  const trayWallMat = trayMat.clone(); trayWallMat.envMapIntensity = 0.3;
  const rrLoop = (w, d, r, y, n = 10) => {          // rounded-rectangle outline, counter-clockwise
    const pts = [], c = [[w / 2 - r, d / 2 - r], [-(w / 2 - r), d / 2 - r], [-(w / 2 - r), -(d / 2 - r)], [w / 2 - r, -(d / 2 - r)]];
    c.forEach(([cx, cz], q) => { for (let i = 0; i <= n; i++) { const a = (q + i / n) * Math.PI / 2; pts.push(new THREE.Vector3(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r)); } });
    return pts;
  };
  function bakingTray(w, d, h) {
    const g = new THREE.Group(), inset = 0.012, r = 0.03;
    const bottom = rrLoop(w - 2 * inset, d - 2 * inset, r - inset * 0.6, 0), top = rrLoop(w, d, r, h);
    // floor
    // triangle fan from the centre: no gaps (the triangulated shape left holes the field showed through)
    const fp = [0, 0, 0], fi = [];
    bottom.forEach((p) => fp.push(p.x, 0, p.z));
    for (let i = 0; i < bottom.length; i++) fi.push(0, 1 + (i + 1) % bottom.length, 1 + i);
    const floorG = new THREE.BufferGeometry(); floorG.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); floorG.setIndex(fi); floorG.computeVertexNormals();
    if (floorG.attributes.normal.getY(0) < 0) { fi.reverse(); floorG.setIndex(fi); floorG.computeVertexNormals(); }
    g.add(new THREE.Mesh(floorG, trayMat));
    // sloped wall: a band between the two outlines, with a soft fillet ring at the bottom
    const rings = [bottom, rrLoop(w - 2 * inset + 0.004, d - 2 * inset + 0.004, r - inset * 0.5, 0.003), top];
    const pos = [], idx = [], m = bottom.length;
    rings.forEach((ring) => ring.forEach((p) => pos.push(p.x, p.y, p.z)));
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < m; i++) {
      const a = k * m + i, b2 = k * m + (i + 1) % m, c = (k + 1) * m + i, e = (k + 1) * m + (i + 1) % m;
      idx.push(a, b2, c, b2, e, c);   // normals face into the tray
    }
    const wallG = new THREE.BufferGeometry(); wallG.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wallG.setIndex(idx); wallG.computeVertexNormals();
    g.add(new THREE.Mesh(wallG, trayWallMat));   // sloped walls mirror the bright surroundings at grazing angles: dimmer reflection
    // rolled rim
    const rim = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rrLoop(w + 0.003, d + 0.003, r + 0.0015, h), true), 160, 0.0028, 10, true);
    g.add(new THREE.Mesh(rim, trayMat));
    return g;
  }
  const blockMat = woodDark;
  for (const [hx, hz] of GEO.holes) {
    const tw = GEO.trayW, td = GEO.trayD, bh = GEO.trayY - DIM.floorY;
    const tray = bakingTray(tw, td, 0.024); tray.position.set(hx, GEO.trayY, hz); inner.add(tray);
    for (const fx of [-1, 1]) for (const fz of [-1, 1]) {
      const bl = box(0.03, bh, 0.03, blockMat); bl.position.set(hx + fx * (tw / 2 - 0.05), DIM.floorY + bh / 2, hz + fz * (td / 2 - 0.05)); inner.add(bl);
    }
  }
  const ventMeshes = [];
  const holeDisc = (v, y, up) => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(GEO.holeR - 0.006, GEO.holeR, 48), darkMetal); ring.rotation.x = up ? -Math.PI / 2 : Math.PI / 2; ring.position.set(v.x, y, v.z); inner.add(ring);
    const grill = new THREE.Mesh(new THREE.CircleGeometry(GEO.holeR - 0.006, 48), new THREE.MeshStandardMaterial({ color: 0x0c0f12, metalness: 0.5, roughness: 0.5, emissive: 0x00c8ff, emissiveIntensity: 0.2, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
    grill.rotation.x = -Math.PI / 2; grill.position.set(v.x, y + (up ? 0.0004 : -0.0004), v.z); inner.add(grill); ventMeshes.push(grill);
  };
  for (const v of VENTS) holeDisc(v, DIM.floorY + 0.001, true);
  // board 40 mm below the cabinet top, two Ø120 mm holes above the inlets
  const bs = new THREE.Shape(); const bw = (W - 2 * t) / 2, bd = D - 0.008;
  bs.moveTo(-bw, -bd / 2); bs.lineTo(bw, -bd / 2); bs.lineTo(bw, bd / 2); bs.lineTo(-bw, bd / 2); bs.closePath();
  for (const [hx, hz] of GEO.holes) { const hp = new THREE.Path(); hp.absarc(hx, -hz, GEO.holeR, 0, Math.PI * 2, true); bs.holes.push(hp); }
  const boardG = new THREE.ExtrudeGeometry(bs, { depth: GEO.plenum.y0 - GEO.y1, bevelEnabled: false, curveSegments: 48 });
  boardG.rotateX(-Math.PI / 2); boardG.translate(0, GEO.y1, 0.004 - 0.004);
  const board = new THREE.Mesh(boardG, woodDark); inner.add(board);
  for (const v of VENTS) holeDisc(v, GEO.y1 - 0.001, false);
  // Ø120 mm holes in the cabinet top under the three top-box fans
  for (const p of TOP_FANS) { const h = new THREE.Mesh(new THREE.CircleGeometry(GEO.holeR, 40), new THREE.MeshBasicMaterial({ color: 0x050607 })); h.rotation.x = -Math.PI / 2; h.position.set(p.x, topY + 0.0006, p.z); cab.add(h); }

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
  fan1.position.set(BACK_FAN.x, BACK_FAN.y, -D / 2 - 0.002); cab.add(fan1);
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

  // ---- state ----
  const state = {
    t: { front: null, mid: null, back: null, out: null }, h: { front: null, mid: null, back: null, out: null },
    fan1: 0, fan2: 0, rpm1: 0, rpm2: 0, flow1: 0, flow2: 0, heater: false, humid: false,
    holo: false, flow: true, mode: 'rh', speed: 1,
  };
  const Qm3s = () => Math.max(1e-5, (state.flow1 + state.flow2) / 3600);

  // ================= chamber model overlays =================
  // Colour ramps (the same in GLSL and JS so labels, legend and volume agree).
  //   humidity: dry amber → teal → deep blue;  temperature: blue → cyan → yellow → red.
  const RAMP_GLSL = `
    vec3 rampRH(float x){ x=clamp(x,0.,1.);
      vec3 a=vec3(1.,.62,.18), b=vec3(.95,.9,.55), c=vec3(.1,.9,.8), d=vec3(.15,.45,1.), e=vec3(.45,.25,1.);
      return x<.25?mix(a,b,x/.25):x<.5?mix(b,c,(x-.25)/.25):x<.75?mix(c,d,(x-.5)/.25):mix(d,e,(x-.75)/.25); }
    vec3 rampT(float x){ x=clamp(x,0.,1.);
      vec3 a=vec3(.12,.25,1.), b=vec3(0.,.9,1.), c=vec3(.95,.95,.3), d=vec3(1.,.55,.1), e=vec3(1.,.15,.15);
      return x<.25?mix(a,b,x/.25):x<.5?mix(b,c,(x-.25)/.25):x<.75?mix(c,d,(x-.5)/.25):mix(d,e,(x-.75)/.25); }`;
  const RAMPS = {
    rh: [[1, 0.62, 0.18], [0.95, 0.9, 0.55], [0.1, 0.9, 0.8], [0.15, 0.45, 1], [0.45, 0.25, 1]],
    t: [[0.12, 0.25, 1], [0, 0.9, 1], [0.95, 0.95, 0.3], [1, 0.55, 0.1], [1, 0.15, 0.15]],
  };
  const rampJS = (mode, x) => {
    const r = RAMPS[mode]; x = Math.max(0, Math.min(1, x)) * 4; const i = Math.min(3, Math.floor(x)), f = x - i;
    return new THREE.Color(...r[i].map((v, k) => v + (r[i + 1][k] - v) * f));
  };

  // Volume: ray-marched 3D texture of the solved field, with iso-shells and a sweeping scan plane.
  const volMin = new THREE.Vector3(GEO.x0 + 0.003, GEO.y0 + 0.003, GEO.z0 + 0.003);
  const volMax = new THREE.Vector3(GEO.x1 - 0.003, GEO.y1 - 0.003, GEO.z1 - 0.003);
  const volUniforms = {
    uTex: { value: null }, uMin: { value: volMin }, uMax: { value: volMax }, uMode: { value: 0 },
    uTime: { value: 0 }, uScan: { value: 0.5 }, uDensity: { value: 1 }, uTrayTop: { value: GEO.trayY + 0.026 },
  };
  const volMat = new THREE.ShaderMaterial({
    uniforms: volUniforms, transparent: true, depthWrite: false, side: THREE.BackSide,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `
      precision highp sampler3D;
      uniform sampler3D uTex; uniform vec3 uMin, uMax; uniform float uMode, uTime, uScan, uDensity, uTrayTop; varying vec3 vW;
      ${RAMP_GLSL}
      void main(){
        vec3 ro = cameraPosition, rd = normalize(vW - cameraPosition);
        vec3 t0 = (uMin - ro) / rd, t1 = (uMax - ro) / rd;
        vec3 tmin = min(t0, t1), tmax = max(t0, t1);
        float tn = max(max(tmin.x, tmin.y), max(tmin.z, 0.)), tf = min(min(tmax.x, tmax.y), tmax.z);
        if (tf <= tn) discard;
        const int STEPS = 96;
        float dt = (tf - tn) / float(STEPS);
        vec3 acc = vec3(0.); float a = 0.;
        float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233))) * 43758.5453);
        for (int i = 0; i < STEPS; i++) {
          vec3 p = ro + rd * (tn + (float(i) + jitter) * dt);
          if (p.y < uTrayTop) continue;   // the trays (whole-tray heat source) and the air under them: not drawn
          vec3 uvw = (p - uMin) / (uMax - uMin);
          float v = texture(uTex, uvw).r;
          vec3 col = uMode < .5 ? rampRH(v) : rampT(v);
          float f = fract(v * 10.), d = min(f, 1. - f);
          float shell = 1. - smoothstep(0., .06, d);                     // iso-surfaces every 10 % of range
          float hy = (p.y - uMin.y) / (uMax.y - uMin.y);
          float scan = 1. - smoothstep(0., .012, abs(hy - uScan));         // the scan plane
          float sa = (0.0045 + shell * 0.03 + scan * (0.12 + shell * 0.5)) * uDensity;
          col *= 0.55 + shell * 0.8 + scan * 0.9;
          acc += (1. - a) * sa * col; a += (1. - a) * sa;
          if (a > .96) break;
        }
        gl_FragColor = vec4(acc / max(a, 1e-3), a);
      }`,
  });
  const vol = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), volMat);
  vol.scale.copy(volMax.clone().sub(volMin)); vol.position.copy(volMin.clone().add(volMax).multiplyScalar(0.5));
  vol.visible = false; vol.renderOrder = 2; root.add(vol);

  // Streamlines: traced through the solved velocity field. Light pulses travel along them at the real
  // local air speed (1× = real time), so fast air through the holes and slow air in the chamber read directly.
  const lineUniforms = { uTime: { value: 0 }, uQ: { value: 0.0167 }, uPeriod: { value: 1.5 }, uOn: { value: 1 } };
  const lineMat = new THREE.ShaderMaterial({
    uniforms: lineUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float tt; attribute float spd; attribute float wgt; varying float vT; varying float vS; varying float vWg;
      void main(){ vT=tt; vS=spd; vWg=wgt; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uTime, uQ, uPeriod, uOn; varying float vT; varying float vS; varying float vWg;
      void main(){
        float t = vT / uQ;                                    // real travel time to here, s
        float a = fract((uTime - t) / uPeriod);
        float pulse = exp(-a * 9.);                           // comet head with a tail behind it
        float sp = vS * uQ;                                   // m/s
        vec3 slow = vec3(.1,.55,.7), fast = vec3(.85,1.,1.);
        vec3 c = mix(slow, fast, clamp(sp / .6, 0., 1.));
        gl_FragColor = vec4(c * (0.22 + pulse * 1.6) * vWg * uOn, 1.);
      }`,
  });
  const lines = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat); lines.renderOrder = 3; root.add(lines);
  const plenumLines = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat); plenumLines.renderOrder = 3; root.add(plenumLines);

  let grid = null, sampV = null;
  function buildStreamlines(G) {
    const { nx, ny, nz, hx, hy, hz } = G;
    const at = (f) => (x, y, z) => {
      const fi = (x - GEO.x0) / hx - 0.5, fj = (y - GEO.y0) / hy - 0.5, fk = (z - GEO.z0) / hz - 0.5;
      const i0 = Math.max(0, Math.min(nx - 2, Math.floor(fi))), j0 = Math.max(0, Math.min(ny - 2, Math.floor(fj))), k0 = Math.max(0, Math.min(nz - 2, Math.floor(fk)));
      const tx = Math.max(0, Math.min(1, fi - i0)), ty = Math.max(0, Math.min(1, fj - j0)), tz = Math.max(0, Math.min(1, fk - k0));
      let s = 0, w = 0;
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) {
        const n = i0 + a + nx * (j0 + b + ny * (k0 + c)); if (G.solid[n]) continue;
        const ww = (a ? tx : 1 - tx) * (b ? ty : 1 - ty) * (c ? tz : 1 - tz); s += ww * f[n]; w += ww;
      }
      return w > 1e-6 ? s / w : 0;
    };
    const ux = at(G.vx), uy = at(G.vy), uz = at(G.vz);
    sampV = (x, y, z) => [ux(x, y, z), uy(x, y, z), uz(x, y, z)];
    const pos = [], tt = [], spd = [], wgt = [];
    const ds = 0.006;
    for (const [cx, cz] of GEO.holes) {
      for (const [r, n] of [[0.012, 5], [0.03, 9], [0.048, 13]]) for (let q = 0; q < n; q++) {
        const ang = (q / n) * Math.PI * 2 + r * 40;
        let p = [cx + Math.cos(ang) * r, GEO.y0 + 0.004, cz + Math.sin(ang) * r], time = 0;
        let v = sampV(...p), sp = Math.hypot(...v);
        for (let step = 0; step < 900; step++) {
          if (sp < 1e-4) break;
          const mid = p.map((c, i) => c + (v[i] / sp) * ds * 0.5);
          const vm = sampV(...mid), sm = Math.hypot(...vm); if (sm < 1e-4) break;
          const np = p.map((c, i) => c + (vm[i] / sm) * ds);
          const nv = sampV(...np), ns = Math.hypot(...nv);
          const nt = time + ds / sm;
          pos.push(...p, ...np); tt.push(time, nt); spd.push(sp, ns); wgt.push(1, 1);
          p = np; v = nv; sp = ns; time = nt;
          if (p[1] > GEO.y1 - 0.003) break;
          if (p[0] < GEO.x0 || p[0] > GEO.x1 || p[2] < GEO.z0 || p[2] > GEO.z1) break;
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('tt', new THREE.Float32BufferAttribute(tt, 1)); g.setAttribute('spd', new THREE.Float32BufferAttribute(spd, 1)); g.setAttribute('wgt', new THREE.Float32BufferAttribute(wgt, 1));
    lines.geometry.dispose(); lines.geometry = g;
    lines.userData.exitTime = Math.max(...tt);  // unit-Q travel time (for the legend)
  }

  // Plenum: from the two board holes to the four fans. Speeds from continuity: each branch carries its
  // fan's share of Q through the 40 mm gap (stream about 120 mm wide), then the fan opening.
  let plenumShare = -1;
  function buildPlenum() {
    const f1 = state.flow1 + state.flow2 > 0 ? state.flow1 / (state.flow1 + state.flow2) : 1;
    if (Math.abs(f1 - plenumShare) < 0.03) return; plenumShare = f1;
    const yP = (GEO.plenum.y0 + GEO.plenum.y1) / 2, gap = GEO.plenum.y1 - GEO.plenum.y0;
    const targets = [...TOP_FANS.map((p) => ({ p: [p.x, GEO.plenum.y1 + 0.03, p.z], share: (1 - f1) / 3, area: Math.PI * 0.055 ** 2 })),
      { p: [BACK_FAN.x, yP, -D / 2 - 0.01], share: f1, area: Math.PI * 0.019 ** 2 }];
    const pos = [], tt = [], spd = [], wgt = [];
    for (const [hx, hz] of GEO.holes) for (const tg of targets) {
      if (tg.share < 0.002) continue;
      const qb = tg.share / 2;                       // per hole, unit Q
      const vGap = qb / (gap * 0.12), vHole = 0.5 / (Math.PI * GEO.holeR ** 2), vFan = (tg.share / 1) / tg.area;
      for (let s = -1; s <= 1; s++) {
        const off = s * 0.018;
        const pts = [[hx + off, GEO.y1 - 0.005, hz + off], [hx + off, yP, hz + off], [(hx + tg.p[0]) / 2 + off, yP, (hz + tg.p[2]) / 2], [tg.p[0] + off * 0.5, yP, tg.p[2] + (tg.p === targets[3].p ? 0 : off * 0.5)], tg.p];
        const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
        const P = curve.getPoints(60); let time = 0;
        for (let i = 0; i < P.length - 1; i++) {
          const a = P[i], b = P[i + 1], y = a.y, last = i > P.length - 8;
          const v = y < GEO.plenum.y0 ? vHole : last ? vFan : vGap;
          const nt = time + a.distanceTo(b) / v;
          pos.push(a.x, a.y, a.z, b.x, b.y, b.z); tt.push(time, nt); spd.push(v, v);
          const w = 0.35 + Math.min(1, tg.share * 3) * 0.65; wgt.push(w, w); time = nt;
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('tt', new THREE.Float32BufferAttribute(tt, 1)); g.setAttribute('spd', new THREE.Float32BufferAttribute(spd, 1)); g.setAttribute('wgt', new THREE.Float32BufferAttribute(wgt, 1));
    plenumLines.geometry.dispose(); plenumLines.geometry = g;
  }

  // The solver runs in a worker: flow once, then the sensor-calibrated fields on every update.
  let model = null, worker = null, pending = false, lastKey = '';
  const tex = { rh: null, t: null }, ranges = { rh: [0, 100], t: [0, 30] };
  function makeTex(f, lo, hi) {
    const { nx, ny, nz } = grid, d = new Uint8Array(nx * ny * nz);
    for (let n = 0; n < d.length; n++) d[n] = Math.max(0, Math.min(255, Math.round(((f[n] - lo) / (hi - lo)) * 255)));
    const t = new THREE.Data3DTexture(d, nx, ny, nz);
    t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
  }
  // Colour range: stretched over the chamber's own spread (5th-95th percentile, so the ambient inlet
  // jets don't squash it) and always covering the sensor readings, so a few % RH or a degree or two
  // runs across the whole colour ramp. The minimum span only stops noise from looking dramatic.
  const span = (f, minSpan, sens) => {
    const a = Float32Array.from(f).sort();
    let lo0 = a[Math.floor(a.length * 0.05)], hi0 = a[Math.floor(a.length * 0.95)];
    for (const v of sens) if (v != null) { lo0 = Math.min(lo0, v); hi0 = Math.max(hi0, v); }
    const c = (lo0 + hi0) / 2, s = Math.max(minSpan, hi0 - lo0) * 1.04; return [c - s / 2, c + s / 2];
  };
  try {
    worker = new Worker(new URL('./flow.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'grid') { grid = m; buildStreamlines(m); buildPlenum(); pending = false; sendUpdate(true); }
      if (m.type === 'field') {
        pending = false;
        if (!m.ok) { model = null; vol.visible = false; emit(); return; }
        model = m;
        const ins = ['front', 'mid', 'back'];
        ranges.rh = span(m.RH, 2, ins.map((k) => state.h[k])); ranges.t = span(m.T, 0.6, ins.map((k) => state.t[k]));
        tex.rh?.dispose(); tex.t?.dispose();
        tex.rh = makeTex(m.RH, ...ranges.rh); tex.t = makeTex(m.T, ...ranges.t);
        applyMode(); emit();
        if (lastKey === 'stale') sendUpdate(true);
      }
    };
    worker.postMessage({ type: 'init' }); pending = true;
  } catch (e) { console.warn('flow model unavailable', e); }
  function sendUpdate(force) {
    if (!grid || !worker) return;
    const key = JSON.stringify([state.t, state.h, state.heater, Math.round(Qm3s() * 36000)]);
    if (!force && key === lastKey) return;
    if (pending) { lastKey = 'stale'; return; }
    lastKey = key; pending = true;
    const pos = Object.fromEntries(['front', 'mid', 'back'].map((k) => [k, { x: SENSORS[k].x, y: SENSORS[k].y, z: SENSORS[k].z }]));
    worker.postMessage({ type: 'update', t: state.t, h: state.h, heater: state.heater, Q: Qm3s(), pos });
  }
  function applyMode() {
    const m = state.mode;
    vol.visible = !!model && m !== 'off';
    if (vol.visible) { volUniforms.uTex.value = tex[m]; volUniforms.uMode.value = m === 'rh' ? 0 : 1; }
  }
  function emit() {
    const Q = Qm3s(), A = Math.PI * GEO.holeR ** 2;
    const crossA = (GEO.x1 - GEO.x0) * (GEO.z1 - GEO.z0), vol_ = crossA * (GEO.y1 - GEO.y0);
    opts.onModel?.({
      ok: !!model, mode: state.mode, range: ranges[state.mode], ramp: RAMPS[state.mode],
      fit: model ? (state.mode === 't' ? model.fitT : model.fitH) : null, fitT: model?.fitT, fitH: model?.fitH, check: model?.check,
      q_m3h: Q * 3600, v_hole: Q / (2 * A), v_chamber: Q / crossA, renewal_s: vol_ / Q,
      transit_s: lines.userData.exitTime ? lines.userData.exitTime / Q : null, speed: state.speed,
    });
  }
  const sampleModel = (k, p) => {
    if (!model || !grid) return null;
    const c = model.check?.[k]; return c ? (state.mode === 't' ? c.t : c.h) : null;
  };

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
  // Real-size UVs: project each face on its dominant plane; the texture's grain (its v axis) follows the
  // board's longest dimension; every board gets its own offset so neighbours don't repeat.
  const TILE = { oak: [0.11, 0.22], ply: [0.16, 0.32] };
  let uvSeed = 11; const rnd01 = () => ((uvSeed = (uvSeed * 16807) % 2147483647) / 2147483647);
  function woodUV(mesh) {
    const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    g.computeVertexNormals(); g.computeBoundingBox();
    const size = g.boundingBox.getSize(new THREE.Vector3()).toArray();
    const longAx = size.indexOf(Math.max(...size));
    const [tw, th] = mesh.material === ply ? TILE.ply : TILE.oak;
    const ou = rnd01() * 4, ov = rnd01() * 4;
    const P = g.attributes.position, N = g.attributes.normal, uv = new Float32Array(P.count * 2);
    for (let i = 0; i < P.count; i++) {
      const n = [Math.abs(N.getX(i)), Math.abs(N.getY(i)), Math.abs(N.getZ(i))];
      const nAx = n.indexOf(Math.max(...n));
      const plane = [0, 1, 2].filter((a) => a !== nAx);
      const along = plane.includes(longAx) && longAx !== nAx ? longAx : (size[plane[0]] >= size[plane[1]] ? plane[0] : plane[1]);
      const across = plane.find((a) => a !== along);
      const c = [P.getX(i), P.getY(i), P.getZ(i)];
      uv[i * 2] = c[across] / tw + ou; uv[i * 2 + 1] = c[along] / th + ov;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    mesh.geometry = g;
  }
  for (const grp of [cab, tb]) grp.traverse((m) => { if (m.isMesh && woods.includes(m.material)) woodUV(m); });
  buildEdges();
  edges.visible = false;
  const woodBase = woods.map((m) => ({ m, color: m.color.clone() }));

  // ---- composer / bloom ----
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.45, 1.05); composer.addPass(bloom);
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

  const tmpV = new THREE.Vector3();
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
    for (const v of ventMeshes) v.material.emissiveIntensity = 0.15 + Math.min(1, (state.flow1 + state.flow2) / 80) * (0.5 + 0.3 * Math.sin(time * 4));
    relayLeds[0].material.color.set(state.heater ? 0xff2a2a : 0x331111);
    // model overlays
    volUniforms.uTime.value = time; volUniforms.uScan.value = 0.5 + 0.5 * Math.sin(time * 0.35);
    lineUniforms.uTime.value += dt * state.speed; lineUniforms.uQ.value = Qm3s();
    lines.visible = plenumLines.visible = state.flow;
    // holo edges follow their meshes (doors and lid move)
    if (edges.visible) for (const e of edges.children) { e.userData.src.updateWorldMatrix(true, false); e.matrix.copy(e.userData.src.matrixWorld); }
    // sensors pulse, halos face the camera, HTML labels follow
    const rect = canvas.getBoundingClientRect();
    for (const [k, n] of Object.entries(sensorNodes)) {
      const v = state.mode === 't' ? state.t[k] : state.h[k], rg = ranges[state.mode === 't' ? 't' : 'rh'];
      const c = v == null ? new THREE.Color(0x4a5a58) : rampJS(state.mode === 't' ? 't' : 'rh', (v - rg[0]) / (rg[1] - rg[0]));
      n.core.material.color.copy(c); n.halo.material.color.copy(c);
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
      buildPlenum(); sendUpdate(false); emit();
    },
    setMode(m) { state.mode = m; applyMode(); emit(); },   // 'rh' | 't' | 'off'
    setFlow(on) { state.flow = on; },
    setSpeed(x) { state.speed = x; emit(); },
    setDoors(open) { for (const d of doors) d.target = open ? 1 : 0; },
    setLid(open) { lidState.target = open ? 1 : 0; },
    setHolo(on) {
      state.holo = on; edges.visible = on;
      for (const { m, color } of woodBase) {
        m.transparent = on; m.opacity = on ? 0.13 : 1; m.depthWrite = !on;
        m.color.copy(on ? new THREE.Color(0x7fffe0) : color); m.needsUpdate = true;
      }
      glass.opacity = on ? 0.04 : 0.16;
      lattice.visible = !on;
      bloom.strength = on ? 0.9 : 0.55;
    },
    focus(what) {
      const views = {
        front: [[0, 0.62, 1.9], [0, 0.5, 0]], inside: [[0.7, 0.8, 1.35], [0, 0.45, 0]],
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
    sampleModel,
  };
}
