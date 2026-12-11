/* GLASS STUDIO — real-time 3D shower studio (Three.js, ES module).
   One bathroom scene + parametric cabins for all 8 shower types.
   Used by shower.html (interactive builder) and products.html (type thumbnails). */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const TYPES = ['hinged', 'walkin', 'sliding', 'pivot', 'ushape', 'niche', 'pentagon', 'bathscreen'];

/* glass looks: tint + absorption + roughness (satin) + flutes */
export const GLASS_LOOKS = {
  clear:  { color: '#ffffff', att: '#cfe9e2', dist: 0.45,  rough: 0.0,  trans: 1,    flute: 0 },
  black:  { color: '#7b7e82', att: '#1c1d1f', dist: 0.045, rough: 0.02, trans: 1,    flute: 0 },
  brown:  { color: '#c09d7c', att: '#5a3a22', dist: 0.03,  rough: 0.02, trans: 1,    flute: 0 },
  satin:  { color: '#f4f7f7', att: '#e6eded', dist: 0.6,   rough: 0.34, trans: 1,    flute: 0 },
  green:  { color: '#b5dcc7', att: '#2c6a4c', dist: 0.035, rough: 0.02, trans: 1,    flute: 0 },
  fluted: { color: '#ffffff', att: '#d2ebe4', dist: 0.45,  rough: 0.05, trans: 1,    flute: 1 },
  blue:   { color: '#b6cdee', att: '#21508e', dist: 0.035, rough: 0.02, trans: 1,    flute: 0 },
  white:  { color: '#f2f2ef', att: '#ffffff', dist: 1,     rough: 0.26, trans: 0.22, flute: 0 },
};
export const FINISH_LOOKS = {
  chrome:   { color: '#f3f4f6', metal: 1,   rough: 0.06 },
  black:    { color: '#161617', metal: 0.4, rough: 0.58 },
  gold:     { color: '#e2bd78', metal: 1,   rough: 0.22 },
  silver:   { color: '#c9cdd1', metal: 1,   rough: 0.34 },
  graphite: { color: '#4c4e53', metal: 1,   rough: 0.3 },
  nickel:   { color: '#bfb8aa', metal: 1,   rough: 0.42 },
  copper:   { color: '#c47d50', metal: 1,   rough: 0.28 },
};

/* default sizes per type, in cm */
export const TYPE_SIZES = {
  hinged:     { w: [70, 120, 90],  h: [180, 230, 200] },
  walkin:     { w: [60, 200, 100], h: [180, 230, 200] },
  sliding:    { w: [100, 200, 140], h: [180, 230, 200] },
  pivot:      { w: [80, 140, 100], h: [180, 230, 200] },
  ushape:     { w: [80, 160, 110], h: [180, 230, 200] },
  niche:      { w: [80, 180, 120], h: [180, 230, 200] },
  pentagon:   { w: [80, 110, 90],  h: [180, 230, 200] },
  bathscreen: { w: [50, 100, 80],  h: [130, 160, 140] },
};

const RW = 3.3, RD = 4.6, RH = 2.65;           // room (m)
const NICHE = { y0: 1.08, y1: 1.42, w: 0.6, d: 0.11 };
const lerp = (a, b, k) => a + (b - a) * k;

/* ---------------- procedural textures ---------------- */
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/* seamless value noise on a wrapped lattice (returns 0..1) */
function noise2(cells, r) {
  const v = new Float32Array(cells * cells).map(() => r());
  const at = (i, j) => v[((j % cells + cells) % cells) * cells + ((i % cells + cells) % cells)];
  const s = t => t * t * (3 - 2 * t);
  return (u, w) => {                       // u, w in 0..1 across the tile
    const x = u * cells, y = w * cells, i = Math.floor(x), j = Math.floor(y), fx = s(x - i), fy = s(y - j);
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
}
/* crackle-veined stone: warped Voronoi cell borders become the white "web"
   veins seen on the brand photos' tiles. Fully tileable. */
function stoneCanvas({ px = 1024, tilesX, tilesY, base, vein, grout, seed, cells = 7, fine = 2.6, strength = .55, warp = .9 }) {
  const r = rng(seed);
  const C1 = cells, C2 = Math.round(cells * fine);
  const pts = (C) => { const a = new Float32Array(C * C * 2); for (let k = 0; k < C * C; k++) { a[k * 2] = r(); a[k * 2 + 1] = r(); } return a; };
  const P1 = pts(C1), P2 = pts(C2);
  const nA = noise2(4, r), nB = noise2(9, r), nC = noise2(26, r), wX = noise2(5, r), wY = noise2(5, r), vis = noise2(6, r);
  const edge = (P, C, u, w) => {
    const x = u * C, y = w * C, ci = Math.floor(x), cj = Math.floor(y);
    let f1 = 9, f2 = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const ii = ci + i, jj = cj + j, k = ((jj % C + C) % C) * C + ((ii % C + C) % C);
      const dx = ii + P[k * 2] - x, dy = jj + P[k * 2 + 1] - y, d = dx * dx + dy * dy;
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    return Math.sqrt(f2) - Math.sqrt(f1);
  };
  const c = document.createElement('canvas'); c.width = c.height = px;
  const g = c.getContext('2d'), img = g.createImageData(px, px), d = img.data;
  for (let y = 0; y < px; y++) {
    const w0 = y / px;
    for (let x = 0; x < px; x++) {
      const u0 = x / px;
      const u = u0 + (wX(u0, w0) - .5) * warp / C1, w = w0 + (wY(u0, w0) - .5) * warp / C1;
      const e1 = edge(P1, C1, u, w), e2 = edge(P2, C2, u, w);
      const l1 = Math.max(0, 1 - e1 / .028), l2 = Math.max(0, 1 - e2 / .04);
      const vv = vis(u0, w0), vk = Math.min(1, Math.max(0, (vv - .32) / .4));
      const veinK = (l1 * l1 * (.25 + vk * .9) + l2 * l2 * .45 * vk) * strength;
      const m = (nA(u0, w0) - .5) * 22 + (nB(u0, w0) - .5) * 12 + (nC(u0, w0) - .5) * 7 + (r() - .5) * 5;
      const i = (y * px + x) * 4, k = Math.min(1, veinK);
      d[i] = base[0] + m + (vein[0] - base[0]) * k;
      d[i + 1] = base[1] + m + (vein[1] - base[1]) * k;
      d[i + 2] = base[2] + m * .95 + (vein[2] - base[2]) * k;
      d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  // grout joints with a hairline highlight on the tile edge
  const gw = px * .0042;
  for (let i = 0; i <= tilesX; i++) { const x = i * px / tilesX; g.fillStyle = grout; g.fillRect(x - gw / 2, 0, gw, px); g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x + gw / 2, 0, 1, px); }
  for (let j = 0; j <= tilesY; j++) { const y = j * px / tilesY; g.fillStyle = grout; g.fillRect(0, y - gw / 2, px, gw); g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(0, y + gw / 2, px, 1); }
  return c;
}
/* soft shadow gradients used for fake ambient occlusion and contact shadows */
function gradTex(kind) {
  const c = document.createElement('canvas'); c.width = 8; c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 128);
  if (kind === 'edge') { gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
  else { gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
  g.fillStyle = gr; g.fillRect(0, 0, 8, 128);
  return new THREE.CanvasTexture(c);   // opaque edge at v=1 (local +y)
}
/* sansevieria in a black ceramic pot — the plant from the brand photos */
function leafCanvas(seed) {
  const r = rng(seed), c = document.createElement('canvas'); c.width = 64; c.height = 512;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 64, 0);
  gr.addColorStop(0, '#9c9a4a'); gr.addColorStop(.12, '#2e4a28'); gr.addColorStop(.5, '#34552e'); gr.addColorStop(.88, '#2e4a28'); gr.addColorStop(1, '#9c9a4a');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 512);
  for (let y = 0; y < 512; y += 9 + r() * 14) {
    g.strokeStyle = `rgba(140,170,110,${.18 + r() * .2})`; g.lineWidth = 2 + r() * 3;
    g.beginPath(); g.moveTo(6, y); for (let x = 6; x <= 58; x += 8) g.lineTo(x, y + Math.sin(x * .2 + r() * 3) * 4); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function makePlant() {
  const grp = new THREE.Group(), r = rng(11);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.115, 0.4, 48), new THREE.MeshPhysicalMaterial({ color: '#141414', roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.3 }));
  pot.position.y = 0.2; pot.castShadow = true; pot.receiveShadow = true; grp.add(pot);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.138, 32), new THREE.MeshStandardMaterial({ color: '#211a14', roughness: 1 }));
  soil.rotation.x = -Math.PI / 2; soil.position.y = 0.385; grp.add(soil);
  const mat = new THREE.MeshStandardMaterial({ map: leafCanvas(5), side: THREE.DoubleSide, roughness: 0.5 });
  for (let i = 0; i < 18; i++) {
    const h = 0.4 + r() * 0.5, w = 0.07 + r() * 0.04;
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0); s.quadraticCurveTo(-w * 0.62, h * 0.6, 0, h); s.quadraticCurveTo(w * 0.62, h * 0.6, w / 2, 0); s.lineTo(-w / 2, 0);
    const geo = new THREE.ShapeGeometry(s, 10), p = geo.attributes.position, uv = geo.attributes.uv;
    const bend = (r() - .5) * 0.18;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k);
      uv.setXY(k, x / w + .5, y / h);
      p.setZ(k, bend * (y / h) ** 2 - Math.abs(x) * 0.35);
    }
    geo.computeVertexNormals();
    const leaf = new THREE.Mesh(geo, mat);
    const a = r() * Math.PI * 2, rad = r() * 0.07;
    leaf.position.set(Math.cos(a) * rad, 0.38, Math.sin(a) * rad);
    leaf.rotation.set((r() - .5) * 0.35, r() * Math.PI * 2, (r() - .5) * 0.25);
    leaf.castShadow = true; grp.add(leaf);
  }
  return grp;
}
function groutCanvas({ px = 512, tilesX, tilesY, tile, line }) {
  const c = document.createElement('canvas'); c.width = c.height = px;
  const g = c.getContext('2d');
  g.fillStyle = tile; g.fillRect(0, 0, px, px);
  g.strokeStyle = line; g.lineWidth = px * .006;
  for (let i = 0; i <= tilesX; i++) { const x = i * px / tilesX; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, px); g.stroke(); }
  for (let j = 0; j <= tilesY; j++) { const y = j * px / tilesY; g.beginPath(); g.moveTo(0, y); g.lineTo(px, y); g.stroke(); }
  return c;
}
function tex(canvas, region, color, aniso) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / region[0], 1 / region[1]);
  t.anisotropy = aniso;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function fluteNormal() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 4;
  const g = c.getContext('2d'); const d = g.createImageData(64, 4);
  for (let x = 0; x < 64; x++) {
    const nx = -Math.cos(x / 64 * Math.PI * 2) * .85, nz = Math.sqrt(1 - nx * nx);
    for (let y = 0; y < 4; y++) { const i = (y * 64 + x) * 4; d.data[i] = (nx * .5 + .5) * 255; d.data[i + 1] = 128; d.data[i + 2] = nz * 255; d.data[i + 3] = 255; }
  }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(36, 1); // ~2.8 cm flutes per metre
  return t;
}

/* world-space UVs so tiles run continuously across separate meshes */
function worldUV(geo) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
    if (nx > .5) uv.setXY(i, p.getZ(i), p.getY(i));
    else if (ny > .5) uv.setXY(i, p.getX(i), p.getZ(i));
    else uv.setXY(i, p.getX(i), p.getY(i));
  }
  uv.needsUpdate = true;
  return geo;
}
function boxAt(x0, x1, y0, y1, z0, z1) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return worldUV(g);
}
/* glass UVs scaled to metres so flutes keep a constant pitch */
function glassBox(w, h, t) {
  const g = new THREE.BoxGeometry(w, h, t);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
  return g;
}

/* ---------------- cabin layouts (metres, back wall z=0, left wall x=0) ---------------- */
const Y0 = 0.008;
function layout(type, W, H, T) {
  const P = Math.PI / 2, glass = [], hw = [], extra = [];
  let focus, head, main;
  const panel = (w, h, cx, cz, ry = 0, yb = Y0) => { glass.push({ w, h, cx, cz, ry, yb }); return glass.length - 1; };
  const box = (s, p, ry = 0) => hw.push({ k: 'box', s, p, ry });
  const cyl = (r, len, p, axis = 'y', ry = 0) => hw.push({ k: 'cyl', r, len, p, axis, ry });
  const handle = (x, z, y = Y0 + 1.05, axisZ = false) => {
    cyl(0.011, 0.34, [x, y, z]);
    [-0.13, 0.13].forEach(o => cyl(0.006, 0.06, [x, y + o, z], axisZ ? 'x' : 'z'));
  };
  const wallClamp = (x, z, y, ry = 0) => box([0.045, 0.06, 0.035], [x, y, z], ry);
  const hingeWall = (x, z, y, alongZ) => box(alongZ ? [0.05, 0.085, 0.026] : [0.026, 0.085, 0.05], [x, y, z]);
  const D = 0.9;

  if (type === 'walkin') {
    const X = 0.95;
    main = panel(W, H, X, W / 2, P);
    [Y0 + 0.32, Y0 + H - 0.32].forEach(y => wallClamp(X, 0.028, y, P));
    const by = Y0 + H - 0.07, bz = Math.min(W - 0.12, W * 0.78);
    cyl(0.0095, X, [X / 2, by, bz], 'x');
    cyl(0.028, 0.012, [0.006, by, bz], 'x');
    box([0.035, 0.05, 0.05], [X, by, bz]);
    extra.push({ k: 'channel', s: [0.03, 0.026, W], p: [X, 0.013, W / 2] });
    focus = { x: 0.5, z: W / 2, w: 1.1, d: W };
    head = 0.48;
  }
  if (type === 'hinged') {
    main = panel(W - 0.006, H, W / 2, D, 0);
    panel(D, H, W, D / 2, P);
    [Y0 + 0.26, Y0 + H - 0.26].forEach(y => hingeWall(0.013, D, y, false));
    handle(W - 0.1, D + 0.035); handle(W - 0.1, D - 0.035);
    [Y0 + 0.32, Y0 + H - 0.32].forEach(y => wallClamp(W, 0.028, y, P));
    [Y0 + 0.02, Y0 + H - 0.02].forEach(y => box([0.03, 0.03, 0.03], [W, y, D]));
    focus = { x: W / 2, z: D / 2, w: W, d: D }; head = W / 2;
  }
  if (type === 'sliding') {
    const pw = W * 0.55, ph = H - 0.04;
    main = panel(pw, ph, pw / 2, D - 0.022, 0);
    panel(pw, ph, W - pw / 2, D + 0.022, 0);
    panel(D - 0.05, H, W, (D - 0.05) / 2, P);
    box([W, 0.028, 0.014], [W / 2, Y0 + H + 0.008, D]);
    box([0.03, 0.05, 0.04], [0.015, Y0 + H + 0.008, D]);
    [0.08, pw - 0.08].forEach(x => cyl(0.022, 0.014, [x, Y0 + ph - 0.03, D - 0.034], 'z'));
    [W - pw + 0.08, W - 0.08].forEach(x => cyl(0.022, 0.014, [x, Y0 + ph - 0.03, D + 0.034], 'z'));
    handle(W - pw + 0.1, D + 0.06); handle(W - pw + 0.1, D - 0.06);
    [Y0 + 0.32, Y0 + H - 0.32].forEach(y => wallClamp(W, 0.028, y, P));
    focus = { x: W / 2, z: D / 2, w: W, d: D }; head = W / 2;
  }
  if (type === 'pivot') {
    const fw = W * 0.36, dw = W - fw - 0.006, a = 0.3;
    panel(fw, H, fw / 2, D, 0);
    const px = fw + 0.004;
    glass.push({ w: dw, h: H, cx: px + Math.cos(a) * dw / 2, cz: D + Math.sin(a) * dw / 2, ry: -a, yb: Y0 });
    main = glass.length - 1;
    panel(D, H, W, D / 2, P);
    const kx = px + Math.cos(a) * 0.07, kz = D + Math.sin(a) * 0.07;
    [Y0 + 0.02, Y0 + H - 0.02].forEach(y => box([0.075, 0.035, 0.03], [kx, y, kz], -a));
    const hx = px + Math.cos(a) * (dw - 0.1), hz = D + Math.sin(a) * (dw - 0.1);
    cyl(0.011, 0.34, [hx, Y0 + 1.05, hz + 0.04]);
    box([0.02, H - 0.04, 0.026], [0.011, Y0 + H / 2, D]);
    [Y0 + 0.32, Y0 + H - 0.32].forEach(y => wallClamp(W, 0.028, y, P));
    focus = { x: W / 2, z: D / 2, w: W, d: D }; head = W / 2;
  }
  if (type === 'ushape') {
    const x0 = 0.42, fw = W * 0.38;
    panel(D, H, x0, D / 2, P);
    panel(D, H, x0 + W, D / 2, P);
    panel(fw, H, x0 + fw / 2, D, 0);
    main = panel(W - fw - 0.006, H, x0 + fw + (W - fw) / 2, D, 0);
    [Y0 + 0.26, Y0 + H - 0.26].forEach(y => box([0.07, 0.085, 0.03], [x0 + fw, y, D]));
    handle(x0 + W - 0.1, D + 0.035); handle(x0 + W - 0.1, D - 0.035);
    [x0, x0 + W].forEach(x => { [Y0 + 0.32, Y0 + H - 0.32].forEach(y => wallClamp(x, 0.028, y, P)); [Y0 + 0.02, Y0 + H - 0.02].forEach(y => box([0.03, 0.03, 0.03], [x, y, D])); });
    cyl(0.0095, D, [x0, Y0 + H - 0.07, D / 2], 'z');
    cyl(0.0095, D, [x0 + W, Y0 + H - 0.07, D / 2], 'z');
    focus = { x: x0 + W / 2, z: D / 2, w: W + 0.2, d: D }; head = x0 + W / 2;
  }
  if (type === 'niche') {
    extra.push({ k: 'wall', b: [W + 0.003, W + 0.16, 0, RH, 0, D + 0.08] });
    const fw = W * 0.42;
    panel(fw, H, fw / 2, D, 0);
    main = panel(W - fw - 0.01, H, fw + (W - fw) / 2, D, 0);
    box([0.02, H - 0.04, 0.026], [0.011, Y0 + H / 2, D]);
    [Y0 + 0.26, Y0 + H - 0.26].forEach(y => hingeWall(W - 0.013, D, y, false));
    handle(fw + 0.1, D + 0.035); handle(fw + 0.1, D - 0.035);
    cyl(0.0095, D, [fw * 0.6, Y0 + H - 0.07, D / 2], 'z');
    focus = { x: W / 2, z: D / 2, w: W, d: D }; head = W / 2;
  }
  if (type === 'pentagon') {
    const a = W * 0.42, b = W * 0.42, L = Math.hypot(W - a, W - b), th = Math.atan2(W - b, W - a);
    panel(a, H, a / 2, W, 0);
    panel(b, H, W, b / 2, P);
    glass.push({ w: L - 0.008, h: H, cx: (a + W) / 2, cz: (W + b) / 2, ry: th, yb: Y0 });
    main = glass.length - 1;
    [Y0 + 0.26, Y0 + H - 0.26].forEach(y => box([0.07, 0.085, 0.03], [a + 0.01, y, W - 0.01], th / 2));
    const hx = W - Math.cos(th) * 0.12, hz = b + Math.sin(th) * 0.12;
    cyl(0.011, 0.34, [hx + 0.03, Y0 + 1.05, hz + 0.03]);
    [Y0 + 0.32, Y0 + H - 0.32].forEach(y => { wallClamp(W, 0.028, y, P); wallClamp(0.028, W, y, 0); });
    focus = { x: W / 2, z: W / 2, w: W, d: W }; head = W / 2;
  }
  if (type === 'bathscreen') {
    extra.push({ k: 'tub' });
    const X = 0.78, yb = 0.556;
    main = panel(W, H, X, W / 2, P, yb);
    [yb + 0.22, yb + H - 0.22].forEach(y => hingeWall(X, 0.013, y, true));
    focus = { x: 0.85, z: 0.4, w: 1.7, d: 0.76 }; head = 0.36;
  }
  return { glass, hw, extra, focus, head, main };
}

/* ---------------- studio ---------------- */
export class ShowerStudio {
  constructor(canvas, { thumb = false } = {}) {
    this.canvas = canvas;
    this.thumb = thumb;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: thumb, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, thumb ? 1.5 : (matchMedia('(max-width: 760px)').matches ? 1.5 : 2)));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 0.95;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.aniso = Math.min(8, r.capabilities.getMaxAnisotropy());

    const s = this.scene = new THREE.Scene();
    s.background = new THREE.Color('#121110');
    const pm = new THREE.PMREMGenerator(r);
    s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    s.environmentIntensity = 0.5;
    RectAreaLightUniformsLib.init();

    this.camera = new THREE.PerspectiveCamera(40, 1, 0.05, 40);
    if (!thumb) {
      const c = this.controls = new OrbitControls(this.camera, canvas);
      c.enableDamping = true; c.dampingFactor = 0.07;
      c.enablePan = false;
      c.minDistance = 1.4; c.maxDistance = 4.8;
      c.minPolarAngle = 0.75; c.maxPolarAngle = 1.62;
      c.minAzimuthAngle = -0.35; c.maxAzimuthAngle = 1.35;
      c.rotateSpeed = 0.6;
    }

    // glow on LEDs/lamps + multisampled HDR pipeline (desktop only)
    if (!thumb && !matchMedia('(max-width: 760px)').matches) {
      const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
      this.composer = new EffectComposer(r, rt);
      this.composer.addPass(new RenderPass(s, this.camera));
      this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.45, 2.2));
      this.composer.addPass(new OutputPass());
    }

    this._materials();
    this.roomGroup = new THREE.Group(); s.add(this.roomGroup);
    this.cabin = new THREE.Group(); s.add(this.cabin);
    this._lights();

    // target (what the user chose) vs display (what is animating)
    this.target = { type: 'walkin', w: 1, h: 2, t: 0.008, glassP: 0, hwP: 0, look: 'clear', finish: 'chrome' };
    this.disp = { ...this.target };
    this.dirty = true;
    this.onFrame = null;
  }

  _materials() {
    const a = this.aniso;
    // 2.4 m texture regions: walls 60×120 tiles, floor 60×60 tiles
    const wallC = stoneCanvas({ px: this.thumb ? 1024 : 1280, tilesX: 4, tilesY: 2, base: [84, 80, 76], vein: [205, 199, 190], grout: "#3a3734", seed: 7, cells: 13, fine: 2.2, strength: .5, warp: 1.4 });
    const floorC = stoneCanvas({ px: 1024, tilesX: 4, tilesY: 4, base: [60, 58, 56], vein: [160, 154, 146], grout: "#232120", seed: 21, cells: 15, fine: 2.2, strength: .42, warp: 1.4 });
    const wallR = groutCanvas({ tilesX: 4, tilesY: 2, tile: '#7d7d7d', line: '#ffffff' });
    const floorR = groutCanvas({ tilesX: 4, tilesY: 4, tile: '#4f4f4f', line: '#ffffff' });
    const wallB = groutCanvas({ tilesX: 4, tilesY: 2, tile: '#ffffff', line: '#000000' });
    const floorB = groutCanvas({ tilesX: 4, tilesY: 4, tile: '#ffffff', line: '#000000' });
    const R = [2.4, 2.4];
    this.wallMat = new THREE.MeshStandardMaterial({ map: tex(wallC, R, 1, a), roughnessMap: tex(wallR, R, 0, a), bumpMap: tex(wallB, R, 0, a), bumpScale: 1.6, roughness: 1, envMapIntensity: 0.6 });
    this.floorMat = new THREE.MeshStandardMaterial({ map: tex(floorC, R, 1, a), roughnessMap: tex(floorR, R, 0, a), bumpMap: tex(floorB, R, 0, a), bumpScale: 1.6, roughness: 1, envMapIntensity: 0.9 });
    this.ceilMat = new THREE.MeshStandardMaterial({ color: '#2a2826', roughness: 0.92 });
    this.aoMat = new THREE.MeshBasicMaterial({ color: '#000', alphaMap: gradTex('edge'), transparent: true, opacity: 0.55, depthWrite: false });
    this.contactMat = new THREE.MeshBasicMaterial({ color: '#000', alphaMap: gradTex('line'), transparent: true, opacity: 0.5, depthWrite: false });
    this.blackMat = new THREE.MeshStandardMaterial({ color: '#141415', metalness: 0.4, roughness: 0.5 });
    this.aluMat = new THREE.MeshStandardMaterial({ color: '#9a9da1', metalness: 1, roughness: 0.35 });
    this.steelMat = new THREE.MeshStandardMaterial({ color: '#bfc2c6', metalness: 1, roughness: 0.25 });
    this.bottleMat = new THREE.MeshPhysicalMaterial({ color: '#2a1609', roughness: 0.12, metalness: 0, clearcoat: 1 });
    this.tubMat = new THREE.MeshPhysicalMaterial({ color: '#d9d6d0', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 });
    this.ledMat = new THREE.MeshStandardMaterial({ color: "#000", emissive: "#ffcf96", emissiveIntensity: 9 });
    this.lampMat = new THREE.MeshStandardMaterial({ color: "#000", emissive: "#fff1dc", emissiveIntensity: 7 });

    this.fluteTex = fluteNormal();
    this.glassMat = new THREE.MeshPhysicalMaterial({
      transmission: 1, roughness: 0, metalness: 0, ior: 1.52, thickness: 0.008,
      color: new THREE.Color('#ffffff'), attenuationColor: new THREE.Color('#cfe9e2'), attenuationDistance: 0.45,
      specularIntensity: 1, envMapIntensity: 1.6, normalMap: this.fluteTex, normalScale: new THREE.Vector2(0, 0),
      clearcoat: 0.3, clearcoatRoughness: 0.02,
    });
    this.metalMat = new THREE.MeshStandardMaterial({ color: '#f3f4f6', metalness: 1, roughness: 0.06, transparent: true, opacity: 0, envMapIntensity: 1.4 });
    this.edgeMat = new THREE.LineBasicMaterial({ color: "#d6f1ec", transparent: true, opacity: this.thumb ? 0.75 : 0.32 });
    this.ghostLine = new THREE.LineBasicMaterial({ color: '#a8dfe2', transparent: true, opacity: 0.8 });
    this.ghostFill = new THREE.MeshBasicMaterial({ color: '#a8dfe2', transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide });
  }

  _lights() {
    const s = this.scene;
    s.add(new THREE.HemisphereLight('#fff3e6', '#2b2723', 0.55));
    const key = this.key = new THREE.SpotLight('#ffe6c9', 46, 6, 0.8, 0.8, 2);
    key.castShadow = true;
    key.shadow.mapSize.set(this.thumb ? 1024 : 2048, this.thumb ? 1024 : 2048);
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
    s.add(key, key.target);
    const fill = this.fill = new THREE.SpotLight('#ffeedd', 30, 7, 0.95, 0.9, 2);
    fill.position.set(RW * 0.72, RH - 0.02, 2.4); fill.target.position.set(RW * 0.55, 0, 1.6);
    s.add(fill, fill.target);
    this.nicheLight = new THREE.PointLight('#ffc98c', 0.6, 0.9, 2);
    s.add(this.nicheLight);
    // LED cove in the ceiling washes the back wall with soft light
    const wash = this.wash = new THREE.RectAreaLight('#ffe4c2', 9, RW, 0.08);
    wash.position.set(RW / 2, RH - 0.02, 0.1); wash.lookAt(RW / 2, 0, 0.0);
    s.add(wash);
  }

  _room(L) {
    const g = this.roomGroup;
    g.children.forEach(m => m.geometry && m.geometry.dispose());
    g.clear();
    const add = (geo, mat, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = shadow; m.castShadow = false; g.add(m); return m; };
    // floor + ceiling
    add(boxAt(-0.2, RW + 0.2, -0.04, 0, -0.2, RD), this.floorMat);
    add(boxAt(-0.2, RW + 0.2, RH, RH + 0.05, -0.2, RD), this.ceilMat, false);
    // side walls
    add(boxAt(-0.15, 0, 0, RH, -0.15, RD), this.wallMat);
    add(boxAt(RW, RW + 0.15, 0, RH, -0.15, RD), this.wallMat);
    // back wall with a lit niche above the mixer
    const nc = Math.max(0.36, Math.min(RW - 0.4, L.head)), nx0 = nc - NICHE.w / 2, nx1 = nc + NICHE.w / 2, nz = -NICHE.d;
    add(boxAt(-0.15, nx0, 0, RH, -0.25, 0), this.wallMat);
    add(boxAt(nx1, RW + 0.15, 0, RH, -0.25, 0), this.wallMat);
    add(boxAt(nx0, nx1, 0, NICHE.y0, -0.25, 0), this.wallMat);
    add(boxAt(nx0, nx1, NICHE.y1, RH, -0.25, 0), this.wallMat);
    add(boxAt(nx0, nx1, NICHE.y0 - 0.02, NICHE.y1, -0.25, nz), this.wallMat);
    const led = add(boxAt(nx0 + 0.01, nx1 - 0.01, NICHE.y1 - 0.012, NICHE.y1 - 0.004, -0.035, -0.02), this.ledMat, false);
    led.receiveShadow = false;
    this.nicheLight.position.set(nc, NICHE.y1 - 0.05, -0.05);
    [-0.14, -0.06, 0.03].forEach((o, i) => {
      const h = [0.19, 0.16, 0.17][i];
      const b = add(new THREE.CylinderGeometry(0.03, 0.03, h, 28), this.bottleMat);
      b.position.set(nc + o, NICHE.y0 + h / 2, nz / 2); b.castShadow = true;
      const cap = add(new THREE.CylinderGeometry(0.012, 0.014, 0.04, 16), this.blackMat);
      cap.position.set(nc + o, NICHE.y0 + h + 0.02, nz / 2);
    });
    // shower fittings (matte black, like the brand photos)
    const fx = Math.max(0.3, Math.min(RW - 0.3, L.head));
    const arm = add(new THREE.CylinderGeometry(0.011, 0.011, 0.38, 16), this.blackMat); arm.rotation.x = Math.PI / 2; arm.position.set(fx, 2.18, 0.19); arm.castShadow = true;
    const rain = add(new THREE.BoxGeometry(0.3, 0.012, 0.3), this.blackMat); rain.position.set(fx, 2.172, 0.38); rain.castShadow = true;
    const riser = add(new THREE.CylinderGeometry(0.011, 0.011, 1.02, 16), this.blackMat); riser.position.set(fx + 0.22, 1.42, 0.035);
    const mix = add(new THREE.CylinderGeometry(0.034, 0.034, 0.07, 24), this.blackMat); mix.rotation.x = Math.PI / 2; mix.position.set(fx + 0.22, 1.0, 0.035);
    const hand = add(new THREE.CylinderGeometry(0.016, 0.012, 0.22, 16), this.blackMat); hand.position.set(fx + 0.22, 1.58, 0.07); hand.rotation.x = 0.25;
    // ceiling LED cove along the back wall
    add(boxAt(0, RW, RH - 0.012, RH, 0.03, 0.07), this.ledMat, false);
    // soft shadows where surfaces meet (fake ambient occlusion)
    const ao = (len, dep, pos, rot, op) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, dep), op ? this.aoMat.clone() : this.aoMat);
      if (op) m.material.opacity = op;
      m.position.set(...pos); m.rotation.set(...rot); m.renderOrder = 1; g.add(m);
    };
    const P = Math.PI / 2;
    ao(RW, 0.5, [RW / 2, 0.002, 0.25], [-P, 0, 0]);
    ao(RD, 0.45, [0.225, 0.002, RD / 2], [-P, 0, P]);
    ao(RD, 0.45, [RW - 0.225, 0.002, RD / 2], [-P, 0, -P]);
    ao(RW, 0.3, [RW / 2, 0.15, 0.002], [0, 0, Math.PI], 0.45);
    ao(RD, 0.3, [0.002, 0.15, RD / 2], [0, P, Math.PI], 0.45);
    ao(RD, 0.3, [RW - 0.002, 0.15, RD / 2], [0, -P, Math.PI], 0.45);
    ao(RH, 0.16, [0.08, RH / 2, 0.002], [0, 0, P], 0.4);
    ao(RH, 0.16, [RW - 0.08, RH / 2, 0.002], [0, 0, -P], 0.4);
    ao(RH, 0.16, [0.002, RH / 2, 0.08], [0, P, -P], 0.4);
    ao(RH, 0.16, [RW - 0.002, RH / 2, 0.08], [0, -P, P], 0.4);
    // plant outside the shower, like the brand photos
    const plant = makePlant();
    plant.position.set(Math.min(RW - 0.3, Math.max(0.3, L.focus.x + L.focus.w / 2 + 0.9)), 0, 0.28);
    plant.traverse(o => { o.receiveShadow = true; });
    g.add(plant);
    // drain + downlights
    if (L.extra.every(e => e.k !== 'tub')) add(boxAt(L.focus.x - Math.min(0.35, L.focus.w / 2 - 0.08), L.focus.x + Math.min(0.35, L.focus.w / 2 - 0.08), 0, 0.002, 0.06, 0.12), this.steelMat, false);
    [[L.focus.x, L.focus.z + 0.1], [RW * 0.72, 2.4]].forEach(([x, z]) => {
      const lamp = add(new THREE.CylinderGeometry(0.045, 0.045, 0.004, 24), this.lampMat, false); lamp.position.set(x, RH - 0.002, z);
    });
    this.key.position.set(L.focus.x, RH - 0.02, L.focus.z + 0.1);
    this.key.target.position.set(L.focus.x + 0.05, 0, L.focus.z + 0.25);
    // extra masonry wall (niche type) and bathtub
    L.extra.forEach(e => {
      if (e.k === 'wall') { const m = add(boxAt(...e.b), this.wallMat); m.castShadow = true; }
      if (e.k === 'tub') {
        const parts = [[0, 1.7, 0, 0.5, 0, 0.76], [0, 1.7, 0.5, 0.556, 0, 0.06], [0, 1.7, 0.5, 0.556, 0.7, 0.76], [0, 0.06, 0.5, 0.556, 0.06, 0.7], [1.64, 1.7, 0.5, 0.556, 0.06, 0.7]];
        parts.forEach(b => { const m = add(boxAt(...b), this.tubMat); m.castShadow = true; });
        const inner = add(boxAt(0.06, 1.64, 0.49, 0.5, 0.06, 0.7), new THREE.MeshPhysicalMaterial({ color: '#e9e6e0', roughness: 0.2, clearcoat: 1 }));
        inner.receiveShadow = true;
      }
    });
  }

  _cabin() {
    const d = this.disp, L = this.layout = layout(d.type, d.w, d.h, d.t);
    const g = this.cabin;
    g.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    g.clear();
    const gp = d.glassP, ease = 1 - Math.pow(1 - gp, 3);
    // ghost outline before glass is chosen
    if (gp < 0.999) {
      L.glass.forEach(p => {
        const geo = new THREE.BoxGeometry(p.w, p.h, 0.01);
        const lines = new THREE.LineSegments(new THREE.EdgesGeometry(geo), this.ghostLine);
        const fill = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), this.ghostFill);
        [lines, fill].forEach(o => { o.position.set(p.cx, p.yb + p.h / 2, p.cz); o.rotation.y = p.ry; g.add(o); });
        geo.dispose();
      });
    }
    // glass rises from the floor once a glass type is picked
    if (gp > 0.001) {
      L.glass.forEach(p => {
        const h = p.h * ease;
        const m = new THREE.Mesh(glassBox(p.w, h, d.t), this.glassMat);
        m.position.set(p.cx, p.yb + h / 2, p.cz); m.rotation.y = p.ry;
        g.add(m);
        if (p.yb < 0.05) {                       // contact shadow where glass meets floor
          const cs = new THREE.Mesh(new THREE.PlaneGeometry(p.w + 0.06, 0.16), this.contactMat);
          cs.rotation.order = 'YXZ'; cs.rotation.set(-Math.PI / 2, p.ry, 0);
          cs.position.set(p.cx, 0.003, p.cz); cs.renderOrder = 1; g.add(cs);
        }
        const eg = new THREE.EdgesGeometry(m.geometry);
        const e = new THREE.LineSegments(eg, this.edgeMat);
        e.position.copy(m.position); e.rotation.y = p.ry; g.add(e);
      });
    }
    // hardware drops in
    const hp = d.hwP;
    if (hp > 0.001) {
      const off = (1 - (1 - Math.pow(1 - hp, 3))) * 0.35;
      L.hw.forEach(h => {
        let geo;
        if (h.k === 'box') geo = new THREE.BoxGeometry(...h.s);
        else { geo = new THREE.CylinderGeometry(h.r, h.r, h.len, 20); if (h.axis === 'x') geo.rotateZ(Math.PI / 2); if (h.axis === 'z') geo.rotateX(Math.PI / 2); }
        const m = new THREE.Mesh(geo, this.metalMat);
        m.position.set(h.p[0], h.p[1] + off, h.p[2]); m.rotation.y = h.ry || 0;
        m.castShadow = true; g.add(m);
      });
    }
    // aluminium floor channel for a walk-in without fittings
    L.extra.forEach(e => {
      if (e.k === 'channel' && gp > 0.5 && this.target.hwP < 0.5) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(...e.s), this.aluMat);
        m.position.set(...e.p); m.castShadow = true; g.add(m);
      }
    });
  }

  /* camera framing for the current type */
  frame(instant) {
    const L = this.layout || layout(this.disp.type, this.disp.w, this.disp.h, this.disp.t);
    const f = L.focus, size = Math.max(f.w, f.d, this.disp.h * 0.85);
    const mp = L.glass[L.main], ty = Math.min(1.25, mp.yb + this.disp.h * 0.52);
    const tgt = new THREE.Vector3(f.x, ty, f.z * 0.9);
    const dist = this.thumb ? 1.75 + size * 0.95 : 2.35 + size * 1.05;
    const az = { bathscreen: 1.0, walkin: 0.66 }[this.disp.type] ?? 0.55, pol = 1.24;
    const pos = new THREE.Vector3(tgt.x + dist * Math.sin(pol) * Math.sin(az), tgt.y + dist * Math.cos(pol), tgt.z + dist * Math.sin(pol) * Math.cos(az));
    pos.x = Math.min(RW - 0.15, pos.x); pos.z = Math.min(RD - 0.2, pos.z);
    if (instant || !this.controls) { this.camera.position.copy(pos); if (this.controls) this.controls.target.copy(tgt); this.camera.lookAt(tgt); this._camGoal = null; }
    else this._camGoal = { pos, tgt };
  }

  setType(type, instant = false) {
    this.target.type = this.disp.type = type;
    const sz = TYPE_SIZES[type];
    this.target.w = this.disp.w = sz.w[2] / 100;
    this.target.h = this.disp.h = sz.h[2] / 100;
    this.layout = layout(type, this.disp.w, this.disp.h, this.disp.t);
    this._room(this.layout);
    this.dirty = true;
    this.frame(true);
  }

  /* partial update: { w, h (metres), t (metres), look, finish, glassP, hwP } */
  set(p) { Object.assign(this.target, p); this.dirty = true; }

  snap() { Object.assign(this.disp, this.target); this._applyLooks(1); this._cabin(); this.dirty = false; }

  _applyLooks(k) {
    const G = GLASS_LOOKS[this.target.look], m = this.glassMat;
    m.color.lerp(new THREE.Color(G.color), k);
    m.attenuationColor.lerp(new THREE.Color(G.att), k);
    m.attenuationDistance = Math.exp(lerp(Math.log(m.attenuationDistance), Math.log(G.dist), k));
    m.roughness = lerp(m.roughness, G.rough, k);
    m.transmission = lerp(m.transmission, G.trans, k);
    const ns = lerp(m.normalScale.x, G.flute * 0.55, k); m.normalScale.set(ns, ns);
    m.thickness = this.disp.t;
    const F = FINISH_LOOKS[this.target.finish], h = this.metalMat;
    h.color.lerp(new THREE.Color(F.color), k);
    h.metalness = lerp(h.metalness, F.metal, k);
    h.roughness = lerp(h.roughness, F.rough, k);
    h.opacity = Math.min(1, this.disp.hwP * 1.4);
    h.transparent = h.opacity < 0.999;
  }

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 1.25 ? 50 : 40;
    this.camera.updateProjectionMatrix();
    if (this.composer) { this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(w, h); }
  }

  tick() {
    const t = this.target, d = this.disp;
    let moving = false;
    ['w', 'h', 't'].forEach(k => { if (Math.abs(d[k] - t[k]) > 0.0004) { d[k] = lerp(d[k], t[k], 0.16); moving = true; } else d[k] = t[k]; });
    ['glassP', 'hwP'].forEach(k => { if (Math.abs(d[k] - t[k]) > 0.002) { d[k] += Math.sign(t[k] - d[k]) * Math.min(Math.abs(t[k] - d[k]), 0.028); moving = true; } else d[k] = t[k]; });
    this._applyLooks(0.12);
    if (moving || this.dirty) { this._cabin(); this.dirty = false; if (moving && this.autoFrame) this.frame(); }
    if (this._camGoal && this.controls) {
      this.camera.position.lerp(this._camGoal.pos, 0.06); this.controls.target.lerp(this._camGoal.tgt, 0.06);
      if (this.camera.position.distanceTo(this._camGoal.pos) < 0.01) this._camGoal = null;
    }
    if (this.controls) {
      this.controls.update();
      const p = this.camera.position;       // keep the camera inside the room
      p.x = Math.min(RW - 0.12, Math.max(0.12, p.x)); p.z = Math.min(RD - 0.12, Math.max(0.3, p.z)); p.y = Math.min(RH - 0.12, Math.max(0.35, p.y));
    }
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera);
    if (this.onFrame) this.onFrame();
  }

  start() { this.resize(); this.renderer.setAnimationLoop(() => this.tick()); }
  stop() { this.renderer.setAnimationLoop(null); }

  /* screen positions of the main panel's width/height label anchors */
  labelPoints() {
    const L = this.layout; if (!L) return null;
    const p = L.glass[L.main], d = this.disp;
    const dir = new THREE.Vector3(Math.cos(p.ry), 0, -Math.sin(p.ry));
    const nrm = new THREE.Vector3(Math.sin(p.ry), 0, Math.cos(p.ry));
    const base = new THREE.Vector3(p.cx, p.yb + 0.06, p.cz).addScaledVector(nrm, 0.06);
    const side = new THREE.Vector3(p.cx, p.yb + p.h / 2, p.cz).addScaledVector(dir, p.w / 2 + 0.05).addScaledVector(nrm, 0.04);
    const proj = (v) => { const q = v.clone().project(this.camera); return { x: (q.x * .5 + .5) * this.canvas.clientWidth, y: (-q.y * .5 + .5) * this.canvas.clientHeight, vis: q.z < 1 }; };
    return { w: proj(base), h: proj(side), wv: Math.round(d.w * 100), hv: Math.round(d.h * 100) };
  }
}

/* render one still per type for the products page (finished cabins, clear glass, chrome) */
export async function renderThumbnails(types = TYPES, size = 520) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  canvas.style.cssText = `width:${size}px;height:${size}px;position:fixed;left:-9999px;top:0`;
  document.body.appendChild(canvas);
  const st = new ShowerStudio(canvas, { thumb: true });
  st.renderer.setSize(size, size, false);
  st.camera.aspect = 1; st.camera.fov = 46; st.camera.updateProjectionMatrix();
  const out = {};
  for (const type of types) {
    st.setType(type, true);
    st.set({ glassP: 1, hwP: 1, look: 'clear', finish: 'chrome', t: 0.008 });
    st.snap();
    st.frame(true);
    st.renderer.render(st.scene, st.camera);
    out[type] = canvas.toDataURL('image/jpeg', 0.84);
    await new Promise(r => setTimeout(r, 0));
  }
  st.renderer.dispose();
  canvas.remove();
  return out;
}
