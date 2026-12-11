/* GLASS STUDIO — real-time 3D studio for every product (Three.js, ES module).
   One engine, four scenes: shower (bathroom), partition (meeting room),
   mirror (vanity with a real reflection) and railing (staircase or terrace).
   Used by builder.html (interactive builder) and products.html (type thumbnails). */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

export const TYPES = {
  shower: ['hinged', 'walkin', 'sliding', 'pivot', 'ushape', 'niche', 'pentagon', 'bathscreen'],
  partition: ['frameless', 'slim', 'loft'],
  mirror: ['rect', 'rounded', 'oval', 'arch'],
  railing: ['standoff', 'channel', 'spigot'],
};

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
  chrome:   { color: '#f3f4f6', metal: 1,    rough: 0.06 },
  black:    { color: '#161617', metal: 0.4,  rough: 0.58 },
  gold:     { color: '#e2bd78', metal: 1,    rough: 0.22 },
  silver:   { color: '#c9cdd1', metal: 1,    rough: 0.34 },
  graphite: { color: '#4c4e53', metal: 1,    rough: 0.3 },
  nickel:   { color: '#bfb8aa', metal: 1,    rough: 0.42 },
  copper:   { color: '#c47d50', metal: 1,    rough: 0.28 },
  white:    { color: '#e9e7e2', metal: 0.05, rough: 0.45 },
};
export const MIRROR_TONES = { silver: '#c3c8cc', graphite: '#5e6368', bronze: '#b88f66', antique: '#a89e8a' };
export const LED_TEMPS = { warm: '#ffc68a', neutral: '#fff0dc', cool: '#d6e8ff' };
export const RAIL_T = { '88': 0.0175, '1010': 0.0215, '1212': 0.0255 };

/* size ranges in cm: [min, max, default] */
const SHOWER_SIZES = {
  hinged:     { w: [70, 120, 90],  h: [180, 230, 200] },
  walkin:     { w: [60, 200, 100], h: [180, 230, 200] },
  sliding:    { w: [100, 200, 140], h: [180, 230, 200] },
  pivot:      { w: [80, 140, 100], h: [180, 230, 200] },
  ushape:     { w: [80, 160, 110], h: [180, 230, 200] },
  niche:      { w: [80, 180, 120], h: [180, 230, 200] },
  pentagon:   { w: [80, 110, 90],  h: [180, 230, 200] },
  bathscreen: { w: [50, 100, 80],  h: [130, 160, 140] },
};
export function sizeRange(product, type, s = {}) {
  if (product === 'shower') return SHOWER_SIZES[type];
  if (product === 'partition') return { w: [100, 600, 300], h: [220, 320, 270] };
  if (product === 'mirror') return {
    rect: { w: [40, 200, 90], h: [40, 200, 70] }, rounded: { w: [40, 200, 90], h: [40, 200, 70] },
    oval: { w: [40, 160, 70], h: [40, 200, 90] }, arch: { w: [40, 160, 70], h: [60, 200, 110] } }[type];
  return s.placement === 'balcony' ? { w: [100, 1200, 400], h: [90, 120, 105] } : { w: [150, 600, 350], h: [90, 120, 100] };
}

const RW = 3.3, RD = 4.6, RH = 2.65;           // bathroom (m)
const NICHE = { y0: 1.08, y1: 1.42, w: 0.6, d: 0.11 };
const OFF = { W: 7, D: 3.2, RD: 10, RH: 3.3 }; // office: partition line at z = D
const TER = 3.2;                               // terrace depth (railing line)
const lerp = (a, b, k) => a + (b - a) * k;
const P2 = Math.PI / 2;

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

/* microcement / plaster walls */
function plasterCanvas({ px = 768, base, seed }) {
  const r = rng(seed), nA = noise2(5, r), nB = noise2(14, r), nC = noise2(40, r);
  const c = document.createElement('canvas'); c.width = c.height = px;
  const g = c.getContext('2d'), img = g.createImageData(px, px), d = img.data;
  for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
    const u = x / px, w = y / px;
    const m = (nA(u, w) - .5) * 26 + (nB(u, w) - .5) * 12 + (nC(u, w) - .5) * 6 + (r() - .5) * 6;
    const i = (y * px + x) * 4;
    d[i] = base[0] + m; d[i + 1] = base[1] + m; d[i + 2] = base[2] + m * .9; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}
/* oak floorboards, 20 cm wide, staggered */
function oakCanvas({ px = 1024, seed }) {
  const r = rng(seed), c = document.createElement('canvas'); c.width = c.height = px;
  const g = c.getContext('2d'), rows = 12, rh = px / rows;
  for (let j = 0; j < rows; j++) {
    let x = -r() * px * .5;
    while (x < px) {
      const len = px * (.35 + r() * .35), tone = r();
      const col = [Math.round(108 + tone * 26), Math.round(86 + tone * 20), Math.round(66 + tone * 15)];
      g.fillStyle = `rgb(${col})`; g.fillRect(x, j * rh, len, rh);
      for (let k = 0; k < 14; k++) {                      // grain
        g.strokeStyle = `rgba(${r() < .5 ? '60,38,20' : '170,130,90'},${.08 + r() * .12})`; g.lineWidth = .6 + r() * 1.4;
        const yy = j * rh + r() * rh; g.beginPath(); g.moveTo(x, yy);
        for (let xx = x; xx < x + len; xx += 20) g.lineTo(xx, yy + Math.sin(xx * .01 + k) * 2.5);
        g.stroke();
      }
      g.fillStyle = 'rgba(20,12,6,.55)'; g.fillRect(x, j * rh, 2, rh);
      x += len;
      if (x > px) { g.fillStyle = `rgb(${col})`; g.fillRect(0, j * rh, x - px, rh); }
    }
    g.fillStyle = 'rgba(20,12,6,.6)'; g.fillRect(0, j * rh, px, 2);
  }
  return c;
}
/* dusk sky gradient (equirect, sampled by v) */
function skyCanvas(stops) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 512;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 512);
  stops.forEach(([o, col]) => gr.addColorStop(o, col));
  g.fillStyle = gr; g.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/* night city skyline with lit windows; transparent above the roofs */
function cityCanvas({ w = 2048, h = 512, seed = 3, sky = null, haze = '#1a2235' }) {
  const r = rng(seed), c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (sky) { const gr = g.createLinearGradient(0, 0, 0, h); sky.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  for (let layer = 0; layer < 2; layer++) {
    let x = 0;
    while (x < w) {
      const bw = 22 + r() * 80, bh = h * (layer ? .1 + r() * .3 : .07 + r() * .16), top = h - bh;
      g.fillStyle = layer ? '#0b0e16' : haze; g.fillRect(x, top, bw, bh);
      if (layer) for (let wy = top + 8; wy < h - 6; wy += 9) for (let wx = x + 5; wx < x + bw - 5; wx += 8) {
        if (r() < .32) { g.fillStyle = r() < .8 ? `rgba(255,${190 + r() * 50 | 0},${120 + r() * 60 | 0},${.55 + r() * .45})` : 'rgba(190,215,255,.7)'; g.fillRect(wx, wy, 3, 4); }
      }
      x += bw + (layer ? 2 + r() * 10 : 0);
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/* antique mirror patina */
function antiqueCanvas(seed = 9) {
  const r = rng(seed), c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  for (let i = 0; i < 260; i++) {
    const x = r() * 512, y = r() * 512, rad = 4 + r() * 46;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(${r() < .5 ? '40,32,22' : '120,100,70'},${.18 + r() * .3})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  const edge = g.createRadialGradient(256, 256, 160, 256, 256, 380);
  edge.addColorStop(0, 'rgba(0,0,0,0)'); edge.addColorStop(1, 'rgba(50,40,28,.55)');
  g.fillStyle = edge; g.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* mirror outlines, centred on the origin */
function shapePts(kind, w, h, n = 48) {
  const pts = [], V = (x, y) => pts.push(new THREE.Vector2(x, y));
  const hw = w / 2, hh = h / 2;
  if (kind === 'rect') { V(-hw, -hh); V(hw, -hh); V(hw, hh); V(-hw, hh); return pts; }
  if (kind === 'oval') { for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * Math.PI * 2; V(Math.cos(a) * hw, Math.sin(a) * hh); } return pts; }
  if (kind === 'rounded') {
    const rr = Math.min(w, h) * 0.14, seg = 10;
    [[hw - rr, -hh + rr, -P2], [hw - rr, hh - rr, 0], [-hw + rr, hh - rr, P2], [-hw + rr, -hh + rr, Math.PI]].forEach(([cx, cy, a0]) => {
      for (let i = 0; i <= seg; i++) { const a = a0 + i / seg * P2; V(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
    });
    return pts;
  }
  // arch: straight sides, semi-elliptical top
  const ry = Math.min(hw, h * 0.6), cy = hh - ry;
  V(-hw, -hh); V(hw, -hh);
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI; V(Math.cos(a) * hw, cy + Math.sin(a) * ry); }
  return pts;
}
function extrudeGlass(pts, t) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: t, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, -t / 2);
  return g;
}

/* ---------------- cabin layouts (metres, back wall z=0, left wall x=0) ---------------- */
const Y0 = 0.008;
function showerParts(type, W, H, T) {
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


/* ---------------- per-product layouts: what to build for the current choices ---------------- */
function labelsFromPanel(p) {
  const dir = [Math.cos(p.ry), 0, -Math.sin(p.ry)], nrm = [Math.sin(p.ry), 0, Math.cos(p.ry)];
  return {
    w: [p.cx + nrm[0] * 0.06, p.yb + 0.06, p.cz + nrm[2] * 0.06],
    h: [p.cx + dir[0] * (p.w / 2 + 0.05) + nrm[0] * 0.04, p.yb + p.h / 2, p.cz + dir[2] * (p.w / 2 + 0.05) + nrm[2] * 0.04],
  };
}

function showerLayout(d) {
  const L = showerParts(d.type, d.w, d.h, d.t);
  const f = L.focus, mp = L.glass[L.main];
  const size = Math.max(f.w, f.d, d.h * 0.85);
  L.room = 'bath';
  L.cam = { tgt: [f.x, Math.min(1.25, mp.yb + d.h * 0.52), f.z * 0.9], az: { bathscreen: 1.0, walkin: 0.66 }[d.type] ?? 0.55, pol: 1.24, dist: d.thumb ? 1.75 + size * 0.95 : 2.35 + size * 1.05 };
  L.labels = labelsFromPanel(mp);
  L.channelOn = d.hwTarget < 0.5;
  return L;
}

function partitionLayout(d) {
  const W = d.w, H = d.h, D = OFF.D, sys = d.type, door = d.door || 'none';
  const glass = [], hw = [], extra = [];
  const box = (s, p, ry = 0) => hw.push({ k: 'box', s, p, ry });
  const cyl = (r, len, p, axis = 'y') => hw.push({ k: 'cyl', r, len, p, axis });
  const prof = sys === 'frameless' ? 0.03 : 0.04, yb = prof, gh = H - 2 * prof;
  const dw = door === 'none' ? 0 : Math.max(0.6, Math.min(door === 'double' ? 1.6 : 0.9, W - 0.3));
  const rest = W - dw, n = Math.max(1, Math.ceil(rest / 1.2)), mw = rest / n;
  for (let i = 0; i < n; i++) glass.push({ w: mw - 0.004, h: gh, cx: mw * (i + .5), cz: D, ry: 0, yb });
  // channels / profiles
  box([W, prof, 0.05], [W / 2, prof / 2, D]);
  box([W, prof, 0.05], [W / 2, H - prof / 2, D]);
  const grid = (x0, w) => {                       // loft muntins over a section
    [1 / 3, 2 / 3].forEach(f => box([w, 0.024, 0.046], [x0 + w / 2, yb + gh * f, D]));
    const k = Math.max(1, Math.round(w / 0.45));
    for (let j = 1; j < k; j++) box([0.022, gh, 0.046], [x0 + j * w / k, H / 2, D]);
  };
  if (sys !== 'frameless') for (let i = 0; i <= n; i++) box([0.032, H, 0.05], [i * mw, H / 2, D]);
  if (sys === 'loft') for (let i = 0; i < n; i++) grid(i * mw, mw);
  const handle = (x, z) => { cyl(0.012, 0.42, [x, 1.05, z]); [-0.17, 0.17].forEach(o => cyl(0.006, Math.abs(z - D) * 2, [x, 1.05 + o, D], 'z')); };
  if (dw) {
    const x0 = rest, cx = rest + dw / 2;
    if (door === 'swing') {
      glass.push({ w: dw - 0.014, h: gh, cx, cz: D, ry: 0, yb });
      [yb + 0.28, yb + gh - 0.28].forEach(y => box([0.03, 0.1, 0.055], [W - 0.016, y, D]));
      handle(x0 + 0.09, D + 0.045); handle(x0 + 0.09, D - 0.045);
      if (sys !== 'frameless') { box([0.03, H, 0.05], [W - 0.015, H / 2, D]); if (sys === 'loft') grid(x0, dw); }
    }
    if (door === 'double') {
      const lw = dw / 2 - 0.008;
      glass.push({ w: lw, h: gh, cx: x0 + dw / 4, cz: D, ry: 0, yb });
      glass.push({ w: lw, h: gh, cx: x0 + dw * 3 / 4, cz: D, ry: 0, yb });
      [yb + 0.28, yb + gh - 0.28].forEach(y => { box([0.03, 0.1, 0.055], [x0 + 0.016, y, D]); box([0.03, 0.1, 0.055], [W - 0.016, y, D]); });
      handle(cx - 0.06, D + 0.045); handle(cx + 0.06, D + 0.045); handle(cx - 0.06, D - 0.045); handle(cx + 0.06, D - 0.045);
      if (sys === 'loft') grid(x0, dw);
    }
    if (door === 'sliding') {
      const lz = D + 0.06, lw = dw + 0.06;
      glass.push({ w: lw, h: gh - 0.04, cx, cz: lz, ry: 0, yb: yb + 0.005 });
      box([dw * 2 + 0.1, 0.05, 0.035], [W - dw - 0.05, H - prof - 0.026, lz]);
      [cx - lw / 2 + 0.1, cx + lw / 2 - 0.1].forEach(x => cyl(0.024, 0.016, [x, H - prof - 0.07, lz + 0.022], 'z'));
      handle(x0 + 0.1, lz + 0.04);
      if (sys === 'loft') { [1 / 3, 2 / 3].forEach(f => box([lw, 0.024, 0.03], [cx, yb + gh * f, lz])); }
    }
  }
  // the glass sits in a wall: solid stub to the right and a bulkhead above
  extra.push({ k: 'box', b: [W, OFF.W + 0.15, 0, OFF.RH, D - 0.07, D + 0.07], mat: 'plaster' });
  if (H < OFF.RH - 0.004) extra.push({ k: 'box', b: [-0.15, W, H, OFF.RH, D - 0.07, D + 0.07], mat: 'plaster' });
  const tx = Math.min(W / 2, 3.1);
  return {
    room: 'office', glass, hw, extra, main: 0,
    cam: { tgt: [tx, 1.4, D], az: 0.32, pol: 1.36, dist: (d.thumb ? 2.4 : 2.9) + Math.min(W, 5) * 0.55 },
    labels: { w: [tx, 0.09, D + 0.1], h: [Math.min(W, 6.4) + 0.28, H / 2, D + 0.1] },
    keyAt: [tx, D + 1.4],
  };
}

function mirrorLayout(d) {
  const w = d.w, h = d.h, vc = RW / 2;
  const bottom = Math.min(1.08, RH - 0.14 - h);
  const cy = bottom + h / 2;
  return {
    room: 'vanity', glass: [], hw: [], extra: [],
    mirror: { kind: d.type, w, h, cx: vc, cy, z: 0.03 },
    cam: { tgt: [vc, Math.min(cy, 1.55), 0.2], az: 0.42, pol: 1.42, dist: (d.thumb ? 1.35 : 1.6) + Math.max(w, h * 0.9) * 1.15 },
    labels: { w: [vc, bottom - 0.05, 0.06], h: [vc + w / 2 + 0.08, cy, 0.06] },
  };
}

function railingLayout(d) {
  const L = d.w, H = d.h, t = d.t, mount = d.type, stair = d.placement !== 'balcony';
  const glass = [], hw = [], extra = [];
  const box = (s, p, rz = 0) => hw.push({ k: 'box', s, p, rz });
  const cyl = (r, len, p, axis = 'y', rz = 0) => hw.push({ k: 'cyl', r, len, p, axis, rz });
  const nP = Math.max(1, Math.ceil(L / 1.25)), pw = L / nP;
  if (stair) {
    const x0 = 0.6, Dz = 1.1, n = Math.max(3, Math.round(L / 0.28)), run = L / n, rise = 0.175, k = rise / run, ang = Math.atan(k);
    for (let i = 0; i < n; i++) extra.push({ k: 'box', b: [x0 + i * run, x0 + L + 1.4, i * rise, (i + 1) * rise, 0, Dz], mat: 'floor', shadow: true });
    for (let i = 0; i < n; i++) extra.push({ k: 'box', b: [x0 + (i + .5) * run - 0.03, x0 + (i + .5) * run + 0.03, (i + 1) * rise + 0.26, (i + 1) * rise + 0.32, 0, 0.008], mat: 'led' });
    const nose = x => rise + (x - x0) * k;
    const g = { standoff: [Dz + 0.04, -0.14], channel: [Dz + 0.045, -0.07], spigot: [Dz - 0.07, 0.07] }[mount];
    const gz = g[0], base = g[1], gh = H - base;
    for (let j = 0; j < nP; j++) {
      const xs = x0 + j * pw + 0.004, w = pw - 0.008;
      const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(w, w * k), new THREE.Vector2(w, w * k + gh), new THREE.Vector2(0, gh)];
      glass.push({ shape: pts, w, h: gh + w * k, ox: xs, oy: nose(xs) + base, oz: gz, ry: 0 });
      if (mount === 'standoff') [0.15, 0.85].forEach(f => {
        const x = xs + w * f, y = nose(x) + base + 0.07;
        cyl(0.024, 0.045, [x, y, gz - 0.025], 'z'); cyl(0.028, 0.012, [x, y, gz + t / 2 + 0.006], 'z');
      });
      if (mount === 'spigot') [0.2, 0.8].forEach(f => {
        const x = xs + w * f, top = (Math.floor((x - x0) / run) + 1) * rise, y1 = nose(x) + base + 0.16;
        box([0.05, y1 - top, 0.05], [x, (top + y1) / 2, gz]);
      });
    }
    const len = L / Math.cos(ang), mid = x0 + L / 2;
    if (mount === 'channel') box([len, 0.12, 0.06], [mid, nose(mid) + base + 0.02, gz], ang);
    const top = nose(mid) + base + gh;
    if (d.rail === 'cap') box([len, 0.035, t + 0.014], [mid, top + 0.015, gz], ang);
    if (d.rail === 'round') {
      cyl(0.022, len, [mid, top + 0.08, gz], 'x', ang);
      for (let j = 0; j <= nP; j++) { const x = x0 + j * pw; cyl(0.007, 0.07, [x, nose(x) + base + gh + 0.04, gz]); }
    }
    return {
      room: 'stair', glass, hw, extra,
      cam: { tgt: [mid, nose(mid) + 0.55, Dz], az: 0.55, pol: 1.32, dist: (d.thumb ? 2.2 : 2.7) + L * 0.55 },
      labels: { w: [mid, nose(mid) + base - 0.1, gz + 0.12], h: [x0 + L + 0.16, nose(x0 + L) + base + gh / 2, gz + 0.06] },
      keyAt: [mid, n * rise + 2.6, 2.4],
    };
  }
  // balcony / terrace
  const g = { standoff: [TER + 0.04, -0.16], channel: [TER - 0.05, 0.04], spigot: [TER - 0.11, 0.08] }[mount];
  const gz = g[0], oy = g[1], gh = H - oy;
  for (let j = 0; j < nP; j++) {
    const cx = (j + .5) * pw;
    glass.push({ w: pw - 0.008, h: gh, cx, cz: gz, ry: 0, yb: oy });
    if (mount === 'standoff') [0.15, 0.85].forEach(f => { const x = j * pw + pw * f; cyl(0.024, 0.045, [x, -0.08, gz - 0.025], 'z'); cyl(0.028, 0.012, [x, -0.08, gz + t / 2 + 0.006], 'z'); });
    if (mount === 'spigot') [0.2, 0.8].forEach(f => box([0.05, 0.24, 0.05], [j * pw + pw * f, 0.12, gz]));
  }
  if (mount === 'channel') box([L, 0.13, 0.08], [L / 2, 0.065, gz]);
  if (d.rail === 'cap') box([L, 0.035, t + 0.014], [L / 2, H + 0.015, gz]);
  if (d.rail === 'round') { cyl(0.022, L, [L / 2, H + 0.08, gz], 'x'); for (let j = 0; j <= nP; j++) cyl(0.007, 0.07, [j * pw, H + 0.04, gz]); }
  const tx = Math.min(L / 2, 2.3);
  return {
    room: 'terrace', glass, hw, extra,
    cam: { tgt: [tx, 0.85, TER], az: 2.55, pol: 1.3, dist: d.thumb ? 3.0 : 3.4 },
    labels: { w: [tx, 0.12, TER - 0.2], h: [tx + 0.9, H / 2, TER - 0.12] },
  };
}

const LAYOUTS = { shower: showerLayout, partition: partitionLayout, mirror: mirrorLayout, railing: railingLayout };

/* ---------------- studio ---------------- */
const DEFAULTS = {
  shower: { look: 'clear', finish: 'chrome', t: 0.008 },
  partition: { look: 'clear', finish: 'black', t: 0.01, door: 'swing' },
  mirror: { tone: 'silver', t: 0.005, frame: 'none', temp: 'warm', finish: 'black' },
  railing: { look: 'clear', finish: 'chrome', t: 0.0215, placement: 'stair', rail: 'round' },
};

export class Studio {
  constructor(canvas, { thumb = false } = {}) {
    this.canvas = canvas;
    this.thumb = thumb;
    const mobile = matchMedia('(max-width: 760px)').matches;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: thumb, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, thumb ? 1.5 : (mobile ? 1.5 : 2)));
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

    this.camera = new THREE.PerspectiveCamera(40, 1, 0.05, 200);
    if (!thumb) {
      const c = this.controls = new OrbitControls(this.camera, canvas);
      c.enableDamping = true; c.dampingFactor = 0.07;
      c.enablePan = false; c.rotateSpeed = 0.6;
    }
    // glow on LEDs/lamps + multisampled HDR pipeline (desktop only)
    if (!thumb && !mobile) {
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
    this.target = { product: 'shower', type: 'walkin', w: 1, h: 2, t: 0.008, glassP: 0, hwP: 0, ledP: 0, look: 'clear', finish: 'chrome', tone: 'silver', temp: 'warm', frame: 'none', door: 'none', placement: 'stair', rail: 'none' };
    this.disp = { ...this.target };
    this.dirty = true;
    this.roomKey = '';
    this.bounds = { x: [0.12, RW - 0.12], y: [0.35, RH - 0.12], z: [0.3, RD - 0.12] };
    this.onFrame = null;
  }

  _materials() {
    const a = this.aniso;
    // 2.4 m texture regions: walls 60×120 tiles, floor 60×60 tiles
    const wallC = stoneCanvas({ px: this.thumb ? 1024 : 1280, tilesX: 4, tilesY: 2, base: [84, 80, 76], vein: [205, 199, 190], grout: '#3a3734', seed: 7, cells: 13, fine: 2.2, strength: .5, warp: 1.4 });
    const floorC = stoneCanvas({ px: 1024, tilesX: 4, tilesY: 4, base: [60, 58, 56], vein: [160, 154, 146], grout: '#232120', seed: 21, cells: 15, fine: 2.2, strength: .42, warp: 1.4 });
    const wallR = groutCanvas({ tilesX: 4, tilesY: 2, tile: '#7d7d7d', line: '#ffffff' });
    const floorR = groutCanvas({ tilesX: 4, tilesY: 4, tile: '#4f4f4f', line: '#ffffff' });
    const wallB = groutCanvas({ tilesX: 4, tilesY: 2, tile: '#ffffff', line: '#000000' });
    const floorB = groutCanvas({ tilesX: 4, tilesY: 4, tile: '#ffffff', line: '#000000' });
    const R = [2.4, 2.4];
    this.wallMat = new THREE.MeshStandardMaterial({ map: tex(wallC, R, 1, a), roughnessMap: tex(wallR, R, 0, a), bumpMap: tex(wallB, R, 0, a), bumpScale: 1.6, roughness: 1, envMapIntensity: 0.6 });
    this.floorMat = new THREE.MeshStandardMaterial({ map: tex(floorC, R, 1, a), roughnessMap: tex(floorR, R, 0, a), bumpMap: tex(floorB, R, 0, a), bumpScale: 1.6, roughness: 1, envMapIntensity: 0.9 });
    this.ceilMat = new THREE.MeshStandardMaterial({ color: '#2a2826', roughness: 0.92 });
    this._lazy = {};
    this.aoMat = new THREE.MeshBasicMaterial({ color: '#000', alphaMap: gradTex('edge'), transparent: true, opacity: 0.55, depthWrite: false });
    this.contactMat = new THREE.MeshBasicMaterial({ color: '#000', alphaMap: gradTex('line'), transparent: true, opacity: 0.5, depthWrite: false });
    this.blackMat = new THREE.MeshStandardMaterial({ color: '#141415', metalness: 0.4, roughness: 0.5 });
    this.aluMat = new THREE.MeshStandardMaterial({ color: '#9a9da1', metalness: 1, roughness: 0.35 });
    this.steelMat = new THREE.MeshStandardMaterial({ color: '#bfc2c6', metalness: 1, roughness: 0.25 });
    this.bottleMat = new THREE.MeshPhysicalMaterial({ color: '#2a1609', roughness: 0.12, metalness: 0, clearcoat: 1 });
    this.tubMat = new THREE.MeshPhysicalMaterial({ color: '#d9d6d0', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 });
    this.ledMat = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffcf96', emissiveIntensity: 9 });
    this.lampMat = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff1dc', emissiveIntensity: 7 });

    this.fluteTex = fluteNormal();
    this.glassMat = new THREE.MeshPhysicalMaterial({
      transmission: 1, roughness: 0, metalness: 0, ior: 1.52, thickness: 0.008,
      color: new THREE.Color('#ffffff'), attenuationColor: new THREE.Color('#cfe9e2'), attenuationDistance: 0.45,
      specularIntensity: 1, envMapIntensity: 1.6, normalMap: this.fluteTex, normalScale: new THREE.Vector2(0, 0),
      clearcoat: 0.3, clearcoatRoughness: 0.02,
    });
    this.metalMat = new THREE.MeshStandardMaterial({ color: '#f3f4f6', metalness: 1, roughness: 0.06, transparent: true, opacity: 0, envMapIntensity: 1.4 });
    this.edgeMat = new THREE.LineBasicMaterial({ color: '#d6f1ec', transparent: true, opacity: this.thumb ? 0.75 : 0.32 });
    this.ghostLine = new THREE.LineBasicMaterial({ color: '#a8dfe2', transparent: true, opacity: 0.8 });
    this.ghostFill = new THREE.MeshBasicMaterial({ color: '#a8dfe2', transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide });
    // mirror parts
    this.mirrorEdgeMat = new THREE.MeshStandardMaterial({ color: '#86aaa2', roughness: 0.15, metalness: 0.2 });
    this.haloMat = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffc68a', emissiveIntensity: 0 });
    this.mirrorTone = new THREE.Color(MIRROR_TONES.silver);
  }
  /* materials only some scenes need, created on first use */
  lazy(name) {
    if (this._lazy[name]) return this._lazy[name];
    const a = this.aniso, m = {
      plaster: () => new THREE.MeshStandardMaterial({ map: tex(plasterCanvas({ base: [88, 84, 79], seed: 4 }), [2, 2], 1, a), roughness: 0.88 }),
      facade: () => new THREE.MeshStandardMaterial({ map: tex(plasterCanvas({ base: [70, 67, 63], seed: 8 }), [2, 2], 1, a), roughness: 0.9 }),
      oak: () => new THREE.MeshStandardMaterial({ map: tex(oakCanvas({ seed: 5 }), [2.4, 2.4], 1, a), roughness: 0.45, envMapIntensity: 0.8 }),
      wood: () => new THREE.MeshStandardMaterial({ color: '#3a2a1e', roughness: 0.45 }),
      fabric: () => new THREE.MeshStandardMaterial({ color: '#232224', roughness: 0.95 }),
      vanity: () => new THREE.MeshStandardMaterial({ color: '#1c1a18', roughness: 0.6 }),
      basin: () => new THREE.MeshPhysicalMaterial({ color: '#141414', roughness: 0.35, clearcoat: 0.4 }),
      basinIn: () => new THREE.MeshStandardMaterial({ color: '#070707', roughness: 0.5 }),
      night: () => new THREE.MeshBasicMaterial({ map: cityCanvas({ w: 2048, h: 1024, seed: 6, sky: [[0, '#05070d'], [.55, '#121a2c'], [1, '#2a2a38']], haze: '#151b2a' }) }),
      sky: () => new THREE.MeshBasicMaterial({ map: skyCanvas([[0, '#08101e'], [.32, '#1b3152'], [.47, '#c98a5c'], [.5, '#e7a46a'], [.515, '#3a2a22'], [.56, '#100e0d'], [1, '#080707']]), side: THREE.BackSide, fog: false }),
      city: () => { const t = cityCanvas({ w: 4096, h: 512, seed: 12 }); t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1); return new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.BackSide }); },
      doorGlass: () => new THREE.MeshPhysicalMaterial({ color: '#0d0f10', metalness: 0.2, roughness: 0.04, clearcoat: 1 }),
      interior: () => new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffcf9e', emissiveIntensity: 1.4 }),
      antique: () => new THREE.MeshBasicMaterial({ map: antiqueCanvas(), transparent: true, opacity: 0, depthWrite: false }),
    }[name]();
    return (this._lazy[name] = m);
  }

  _lights() {
    const s = this.scene, L = this.lights = {};
    L.hemi = new THREE.HemisphereLight('#fff3e6', '#2b2723', 0.55); s.add(L.hemi);
    L.key = new THREE.SpotLight('#ffe6c9', 46, 8, 0.8, 0.8, 2);
    L.key.castShadow = true;
    L.key.shadow.mapSize.set(this.thumb ? 1024 : 2048, this.thumb ? 1024 : 2048);
    L.key.shadow.bias = -0.0004; L.key.shadow.normalBias = 0.02; L.key.shadow.radius = 4;
    s.add(L.key, L.key.target);
    L.fill = new THREE.SpotLight('#ffeedd', 30, 9, 0.95, 0.9, 2); s.add(L.fill, L.fill.target);
    L.niche = new THREE.PointLight('#ffc98c', 0.6, 0.9, 2); s.add(L.niche);
    L.wash = new THREE.RectAreaLight('#ffe4c2', 9, RW, 0.08); s.add(L.wash);
    L.pend = new THREE.PointLight('#ffd6a8', 0, 5, 2); s.add(L.pend);
    L.mirror = new THREE.RectAreaLight('#ffc68a', 0, 1, 1); s.add(L.mirror);
    L.sun = new THREE.DirectionalLight('#ffb27a', 0);
    L.sun.castShadow = true; L.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(L.sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
    L.sun.shadow.bias = -0.0005; L.sun.shadow.normalBias = 0.03;
    s.add(L.sun, L.sun.target);
    L.sconces = [new THREE.PointLight('#ffcf98', 0, 4, 2), new THREE.PointLight('#ffcf98', 0, 4, 2)];
    L.sconces.forEach(l => s.add(l));
  }

  /* ---- scene shells ---- */
  _ao(g, len, dep, pos, rot, op) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, dep), op ? this.aoMat.clone() : this.aoMat);
    if (op) m.material.opacity = op;
    m.position.set(...pos); m.rotation.set(...rot); m.renderOrder = 1; g.add(m);
  }
  _aoBox(g, W, D, H) {                // corner shadows for a room [0..W]×[0..H]×[0..D]
    this._ao(g, W, 0.5, [W / 2, 0.002, 0.25], [-P2, 0, 0]);
    this._ao(g, D, 0.45, [0.225, 0.002, D / 2], [-P2, 0, P2]);
    this._ao(g, D, 0.45, [W - 0.225, 0.002, D / 2], [-P2, 0, -P2]);
    this._ao(g, W, 0.3, [W / 2, 0.15, 0.002], [0, 0, Math.PI], 0.45);
    this._ao(g, D, 0.3, [0.002, 0.15, D / 2], [0, P2, Math.PI], 0.45);
    this._ao(g, D, 0.3, [W - 0.002, 0.15, D / 2], [0, -P2, Math.PI], 0.45);
    this._ao(g, H, 0.16, [0.08, H / 2, 0.002], [0, 0, P2], 0.4);
    this._ao(g, H, 0.16, [W - 0.08, H / 2, 0.002], [0, 0, -P2], 0.4);
    this._ao(g, H, 0.16, [0.002, H / 2, 0.08], [0, P2, -P2], 0.4);
    this._ao(g, H, 0.16, [W - 0.002, H / 2, 0.08], [0, -P2, P2], 0.4);
  }
  _lightsFor(cfg) {
    const L = this.lights;
    L.hemi.color.set(cfg.hemi?.[0] || '#fff3e6'); L.hemi.groundColor.set(cfg.hemi?.[1] || '#2b2723'); L.hemi.intensity = cfg.hemi?.[2] ?? 0.55;
    L.key.intensity = cfg.key ?? 46; L.fill.intensity = cfg.fill ?? 30;
    L.niche.intensity = cfg.niche ?? 0; L.wash.intensity = cfg.wash ?? 0; L.pend.intensity = cfg.pend ?? 0;
    L.sun.intensity = cfg.sun ?? 0; L.sconces.forEach(l => { l.intensity = cfg.sconce ?? 0; });
    L.mirror.intensity = 0;
    this.scene.background = cfg.bg instanceof THREE.Color ? cfg.bg : new THREE.Color(cfg.bg || '#121110');
    this.scene.environmentIntensity = cfg.env ?? 0.5;
    if (this.controls) Object.assign(this.controls, cfg.orbit);
    this.bounds = cfg.bounds;
  }

  _room(L) {
    const g = this.roomGroup;
    g.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    g.clear();
    const add = (geo, mat, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = shadow; m.castShadow = false; g.add(m); return m; };
    const lamp = (x, z, y) => { const m = add(new THREE.CylinderGeometry(0.045, 0.045, 0.004, 24), this.lampMat, false); m.position.set(x, y - 0.002, z); };
    const ORB = { enablePan: false };
    const BATH = { minDistance: 1.4, maxDistance: 4.8, minPolarAngle: 0.75, maxPolarAngle: 1.62, minAzimuthAngle: -0.35, maxAzimuthAngle: 1.35, ...ORB };
    const bathBounds = { x: [0.12, RW - 0.12], y: [0.35, RH - 0.12], z: [0.3, RD - 0.12] };

    if (L.room === 'bath' || L.room === 'vanity') {
      const vanity = L.room === 'vanity', rd = vanity ? 3.8 : RD;
      add(boxAt(-0.2, RW + 0.2, -0.04, 0, -0.2, rd + 0.2), this.floorMat);
      add(boxAt(-0.2, RW + 0.2, RH, RH + 0.05, -0.2, rd + 0.2), this.ceilMat, false);
      add(boxAt(-0.15, 0, 0, RH, -0.15, rd), this.wallMat);
      add(boxAt(RW, RW + 0.15, 0, RH, -0.15, rd), this.wallMat);
      if (vanity) {
        add(boxAt(-0.15, RW + 0.15, 0, RH, -0.25, 0), this.wallMat);                       // back wall behind the mirror
        add(boxAt(-0.15, RW + 0.15, 0, RH, rd, rd + 0.15), this.wallMat);                  // the mirror reflects this wall
      }
      add(boxAt(0, RW, RH - 0.012, RH, 0.03, 0.07), this.ledMat, false);                   // ceiling LED cove
      this._aoBox(g, RW, rd, RH);
      this.lights.wash.width = RW; this.lights.wash.position.set(RW / 2, RH - 0.02, 0.1); this.lights.wash.lookAt(RW / 2, 0, 0);
      this.lights.fill.position.set(RW * 0.72, RH - 0.02, vanity ? 2.2 : 2.4); this.lights.fill.target.position.set(RW * 0.55, 0, 1.6);
      if (!vanity) {
        // back wall with a lit niche above the mixer
        const nc = Math.max(0.36, Math.min(RW - 0.4, L.head)), nx0 = nc - NICHE.w / 2, nx1 = nc + NICHE.w / 2, nz = -NICHE.d;
        add(boxAt(-0.15, nx0, 0, RH, -0.25, 0), this.wallMat);
        add(boxAt(nx1, RW + 0.15, 0, RH, -0.25, 0), this.wallMat);
        add(boxAt(nx0, nx1, 0, NICHE.y0, -0.25, 0), this.wallMat);
        add(boxAt(nx0, nx1, NICHE.y1, RH, -0.25, 0), this.wallMat);
        add(boxAt(nx0, nx1, NICHE.y0 - 0.02, NICHE.y1, -0.25, nz), this.wallMat);
        add(boxAt(nx0 + 0.01, nx1 - 0.01, NICHE.y1 - 0.012, NICHE.y1 - 0.004, -0.035, -0.02), this.ledMat, false);
        this.lights.niche.position.set(nc, NICHE.y1 - 0.05, -0.05);
        [-0.14, -0.06, 0.03].forEach((o, i) => {
          const h = [0.19, 0.16, 0.17][i];
          const b = add(new THREE.CylinderGeometry(0.03, 0.03, h, 28), this.bottleMat); b.position.set(nc + o, NICHE.y0 + h / 2, nz / 2); b.castShadow = true;
          const cap = add(new THREE.CylinderGeometry(0.012, 0.014, 0.04, 16), this.blackMat); cap.position.set(nc + o, NICHE.y0 + h + 0.02, nz / 2);
        });
        // shower fittings (matte black, like the brand photos)
        const fx = Math.max(0.3, Math.min(RW - 0.3, L.head));
        const arm = add(new THREE.CylinderGeometry(0.011, 0.011, 0.38, 16), this.blackMat); arm.rotation.x = P2; arm.position.set(fx, 2.18, 0.19); arm.castShadow = true;
        const rain = add(new THREE.BoxGeometry(0.3, 0.012, 0.3), this.blackMat); rain.position.set(fx, 2.172, 0.38); rain.castShadow = true;
        const riser = add(new THREE.CylinderGeometry(0.011, 0.011, 1.02, 16), this.blackMat); riser.position.set(fx + 0.22, 1.42, 0.035);
        const mix = add(new THREE.CylinderGeometry(0.034, 0.034, 0.07, 24), this.blackMat); mix.rotation.x = P2; mix.position.set(fx + 0.22, 1.0, 0.035);
        const hand = add(new THREE.CylinderGeometry(0.016, 0.012, 0.22, 16), this.blackMat); hand.position.set(fx + 0.22, 1.58, 0.07); hand.rotation.x = 0.25;
        if (L.extra.every(e => e.k !== 'tub')) add(boxAt(L.focus.x - Math.min(0.35, L.focus.w / 2 - 0.08), L.focus.x + Math.min(0.35, L.focus.w / 2 - 0.08), 0, 0.002, 0.06, 0.12), this.steelMat, false);
        L.extra.forEach(e => {
          if (e.k !== 'tub') return;
          [[0, 1.7, 0, 0.5, 0, 0.76], [0, 1.7, 0.5, 0.556, 0, 0.06], [0, 1.7, 0.5, 0.556, 0.7, 0.76], [0, 0.06, 0.5, 0.556, 0.06, 0.7], [1.64, 1.7, 0.5, 0.556, 0.06, 0.7]]
            .forEach(b => { const m = add(boxAt(...b), this.tubMat); m.castShadow = true; });
          add(boxAt(0.06, 1.64, 0.49, 0.5, 0.06, 0.7), new THREE.MeshPhysicalMaterial({ color: '#e9e6e0', roughness: 0.2, clearcoat: 1 }));
        });
        lamp(L.focus.x, L.focus.z + 0.1, RH); lamp(RW * 0.72, 2.4, RH);
        this.lights.key.position.set(L.focus.x, RH - 0.02, L.focus.z + 0.1);
        this.lights.key.target.position.set(L.focus.x + 0.05, 0, L.focus.z + 0.25);
        this._lightsFor({ niche: 0.6, wash: 9, orbit: BATH, bounds: bathBounds });
      } else {
        // floating vanity with a black vessel basin, under the mirror
        const vc = RW / 2, mat = n => this.lazy(n);
        const cab = add(boxAt(vc - 0.55, vc + 0.55, 0.4, 0.85, 0, 0.48), mat('vanity')); cab.castShadow = true;
        add(boxAt(vc - 0.549, vc + 0.549, 0.62, 0.624, 0.481, 0.482), this.blackMat, false);
        const top = add(boxAt(vc - 0.57, vc + 0.57, 0.85, 0.88, 0, 0.5), this.floorMat); top.castShadow = true;
        const bs = add(boxAt(vc - 0.25, vc + 0.25, 0.88, 1.0, 0.1, 0.42), mat('basin')); bs.castShadow = true;
        add(boxAt(vc - 0.225, vc + 0.225, 0.999, 1.001, 0.125, 0.395), mat('basinIn'), false);
        const sp = add(new THREE.CylinderGeometry(0.012, 0.014, 0.28, 18), this.blackMat); sp.position.set(vc, 1.02, 0.05); sp.castShadow = true;
        const arm = add(new THREE.CylinderGeometry(0.01, 0.01, 0.16, 16), this.blackMat); arm.rotation.x = P2; arm.position.set(vc, 1.15, 0.12);
        const soap = add(new THREE.CylinderGeometry(0.03, 0.03, 0.17, 24), this.bottleMat); soap.position.set(vc + 0.42, 0.965, 0.3); soap.castShadow = true;
        lamp(vc, 0.9, RH); lamp(vc, 2.6, RH);
        this.lights.key.position.set(vc, RH - 0.02, 0.95); this.lights.key.target.position.set(vc, 0.9, 0.2);
        this._lightsFor({ key: 34, fill: 22, wash: 5, orbit: { ...BATH, minDistance: 0.9, maxDistance: 3.4, minAzimuthAngle: -0.9, maxAzimuthAngle: 0.9 }, bounds: { x: [0.12, RW - 0.12], y: [0.35, RH - 0.12], z: [0.3, rd - 0.12] } });
      }
    }

    if (L.room === 'office') {
      const W = OFF.W, D = OFF.RD, H = OFF.RH, oak = this.lazy('oak'), pl = this.lazy('plaster');
      add(boxAt(-0.2, W + 0.2, -0.04, 0, -0.2, D), oak);
      add(boxAt(-0.2, W + 0.2, H, H + 0.05, -0.2, D), this.ceilMat, false);
      add(boxAt(-0.15, 0, 0, H, -0.15, D), pl);
      add(boxAt(W, W + 0.15, 0, H, -0.15, D), pl);
      // meeting-room back wall with a wide window onto the night city
      const wx0 = 0.9, wx1 = 5.1, wy0 = 0.85, wy1 = 2.75;
      add(boxAt(-0.15, wx0, 0, H, -0.2, 0), pl); add(boxAt(wx1, W + 0.15, 0, H, -0.2, 0), pl);
      add(boxAt(wx0, wx1, 0, wy0, -0.2, 0), pl); add(boxAt(wx0, wx1, wy1, H, -0.2, 0), pl);
      const fr = (b) => { const m = add(boxAt(...b), this.blackMat); m.castShadow = true; };
      fr([wx0, wx1, wy0, wy0 + 0.05, -0.14, -0.06]); fr([wx0, wx1, wy1 - 0.05, wy1, -0.14, -0.06]);
      for (let x = wx0; x <= wx1 + 0.001; x += (wx1 - wx0) / 4) fr([x - 0.025, x + 0.025, wy0, wy1, -0.14, -0.06]);
      const view = add(new THREE.PlaneGeometry(14, 7), this.lazy('night'), false); view.position.set(3, 1.8, -3.2);
      // table, chairs and a linear pendant
      const wood = this.lazy('wood'), fab = this.lazy('fabric');
      const tb = add(boxAt(1.6, 3.6, 0.72, 0.76, 0.9, 1.9), wood); tb.castShadow = true;
      [1.78, 3.42].forEach(x => { const m = add(boxAt(x - 0.025, x + 0.025, 0, 0.72, 1.05, 1.75), this.blackMat); m.castShadow = true; });
      [1.95, 2.6, 3.25].forEach(x => [[0.55, 0.3], [2.25, 2.5]].forEach(([z, zb]) => {
        const seat = add(boxAt(x - 0.23, x + 0.23, 0.44, 0.5, z - 0.22, z + 0.22), fab); seat.castShadow = true;
        const bz = z < 1.4 ? z - 0.21 : z + 0.21;
        const back = add(boxAt(x - 0.22, x + 0.22, 0.5, 0.95, bz - 0.025, bz + 0.025), fab); back.castShadow = true;
        const stem = add(new THREE.CylinderGeometry(0.025, 0.025, 0.44, 12), this.blackMat); stem.position.set(x, 0.22, z);
      }));
      add(boxAt(1.9, 3.3, 2.36, 2.39, 1.36, 1.44), this.lampMat, false);
      [2.0, 3.2].forEach(x => { const c = add(new THREE.CylinderGeometry(0.002, 0.002, H - 2.39, 6), this.blackMat, false); c.position.set(x, (H + 2.39) / 2, 1.4); });
      this.lights.pend.position.set(2.6, 2.25, 1.4);
      for (let x = 1; x < W; x += 2) for (const z of [1.6, OFF.D + 1.6, OFF.D + 4]) lamp(x, z, H);
      this._aoBox(g, W, D, H);
      this.lights.key.position.set(3, H - 0.02, OFF.D + 1.4); this.lights.key.target.position.set(3, 0, OFF.D - 0.4);
      this.lights.fill.position.set(W * 0.6, H - 0.02, OFF.D + 4.5); this.lights.fill.target.position.set(W * 0.5, 0, OFF.D + 2);
      this._lightsFor({ hemi: ['#fff2e4', '#3a3026', 0.75], key: 60, fill: 40, pend: 3.5, orbit: { minDistance: 1.6, maxDistance: 9, minPolarAngle: 0.9, maxPolarAngle: 1.62, minAzimuthAngle: -0.9, maxAzimuthAngle: 0.9, ...ORB }, bounds: { x: [0.2, W - 0.2], y: [0.4, H - 0.15], z: [OFF.D + 0.4, D - 0.2] } });
    }

    if (L.room === 'stair') {
      const W = 9.5, H = 8;
      add(boxAt(-1, W, -0.04, 0, -0.2, 9), this.floorMat);
      add(boxAt(-1, W, 0, H, -0.2, 0), this.wallMat);
      add(boxAt(-1.15, -1, 0, H, -0.2, 9), this.wallMat);
      this._ao(g, W + 1, 0.5, [(W - 1) / 2, 0.002, 0.25], [-P2, 0, 0]);
      this.lights.wash.width = W; this.lights.wash.position.set(W / 2 - 0.5, 4.6, 0.12); this.lights.wash.lookAt(W / 2 - 0.5, 0, 0);
      this.lights.fill.position.set(4, 6, 5); this.lights.fill.target.position.set(3, 0, 1);
      this._lightsFor({ hemi: ['#fff1e2', '#2b2723', 0.6], key: 70, fill: 50, wash: 10, orbit: { minDistance: 1.6, maxDistance: 9, minPolarAngle: 0.75, maxPolarAngle: 1.62, minAzimuthAngle: -0.6, maxAzimuthAngle: 1.2, ...ORB }, bounds: { x: [-0.8, W - 0.2], y: [0.35, 7.5], z: [1.5, 8.8] } });
    }

    if (L.room === 'terrace') {
      const fac = this.lazy('facade');
      add(boxAt(-3, 15, -0.3, 0, 0, TER), this.floorMat);
      add(boxAt(-3, 15, -0.3, 3.3, -0.25, 0), fac);
      add(boxAt(-3, 15, 3.0, 3.25, -0.25, 1.2), fac);                        // canopy
      const dg = add(boxAt(0.6, 3.4, 0, 2.5, -0.02, 0.005), this.lazy('doorGlass'), false);
      dg.renderOrder = 1;
      add(boxAt(0.6, 3.4, 0, 2.5, -1.2, -1.19), this.lazy('interior'), false);
      [0.6, 2.0, 3.4].forEach(x => add(boxAt(x - 0.025, x + 0.025, 0, 2.5, -0.03, 0.02), this.blackMat));
      add(boxAt(0.6, 3.4, 2.47, 2.52, -0.03, 0.02), this.blackMat);
      [[-0.4, 2.1], [4.4, 2.1]].forEach(([x, y], i) => {
        add(boxAt(x - 0.04, x + 0.04, y - 0.12, y + 0.12, 0, 0.06), this.blackMat);
        add(boxAt(x - 0.03, x + 0.03, y + 0.12, y + 0.125, 0.01, 0.05), this.ledMat, false);
        add(boxAt(x - 0.03, x + 0.03, y - 0.125, y - 0.12, 0.01, 0.05), this.ledMat, false);
        this.lights.sconces[i].position.set(x, y, 0.25);
      });
      const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), this.lazy('sky')); g.add(sky);
      const city = new THREE.Mesh(new THREE.CylinderGeometry(70, 70, 16, 64, 1, true), this.lazy('city')); city.position.y = 3.6; g.add(city);
      this._ao(g, 18, 0.5, [6, 0.002, 0.25], [-P2, 0, 0]);
      this.lights.sun.position.set(-6, 2.4, 14); this.lights.sun.target.position.set(3, 0, 1.5);
      this._lightsFor({ hemi: ['#a8bad8', '#3b2b20', 0.6], key: 0, fill: 0, sun: 2.6, sconce: 1.2, env: 0.55, bg: '#0a0f1a', orbit: { minDistance: 1.4, maxDistance: 7, minPolarAngle: 0.85, maxPolarAngle: 1.62, minAzimuthAngle: 1.75, maxAzimuthAngle: Math.PI, ...ORB }, bounds: { x: [-2.5, 14], y: [0.4, 2.9], z: [0.3, TER - 0.25] } });
    }
  }

  _ctx() { return { ...this.disp, thumb: this.thumb, hwTarget: this.target.hwP }; }

  _cabin() {
    const d = this.disp, L = this.layout = LAYOUTS[d.product](this._ctx());
    const key = `${d.product}:${d.type}:${L.room}`;
    if (key !== this.roomKey) { this._room(L); this.roomKey = key; }
    if (L.keyAt) { this.lights.key.position.set(L.keyAt[0], this.lights.key.position.y, L.keyAt[1]); this.lights.key.target.position.set(L.keyAt[0], 0, L.keyAt[1] - 1.2); }
    const g = this.cabin;
    g.traverse(o => { if (o.geometry && o !== this.reflector) o.geometry.dispose(); });
    g.clear();
    const gp = d.glassP, ease = 1 - Math.pow(1 - gp, 3);
    const MAT = { floor: this.floorMat, wall: this.wallMat, led: this.ledMat, alu: this.aluMat, black: this.blackMat };
    // structure that depends on the size (stairs, niche wall, partition wall stub, ...)
    L.extra.forEach(e => {
      if (e.k === 'wall' || e.k === 'box') {
        const m = new THREE.Mesh(boxAt(...e.b), MAT[e.mat || 'wall'] || this.lazy(e.mat));
        m.receiveShadow = true; m.castShadow = e.mat !== 'led'; g.add(m);
      }
      if (e.k === 'channel' && gp > 0.5 && L.channelOn) { const m = new THREE.Mesh(new THREE.BoxGeometry(...e.s), this.aluMat); m.position.set(...e.p); m.castShadow = true; g.add(m); }
    });
    const geoFor = (p, t) => p.shape ? extrudeGlass(p.shape, t) : glassBox(p.w, p.h, t);
    const place = (o, p, sy = 1, h = p.h) => {
      if (p.shape) { o.position.set(p.ox, p.oy, p.oz); o.scale.y = sy; }
      else o.position.set(p.cx, p.yb + h / 2, p.cz);
      o.rotation.y = p.ry;
    };
    // ghost outline before the glass is chosen
    if (gp < 0.999) {
      L.glass.forEach(p => {
        const geo = geoFor(p, 0.01);
        const lines = new THREE.LineSegments(new THREE.EdgesGeometry(geo), this.ghostLine);
        place(lines, p); g.add(lines);
        if (!p.shape) { const fill = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), this.ghostFill); place(fill, p); g.add(fill); }
        geo.dispose();
      });
    }
    // glass rises from the floor
    if (gp > 0.001) {
      L.glass.forEach(p => {
        const h = p.h * ease;
        const m = new THREE.Mesh(p.shape ? extrudeGlass(p.shape, d.t) : glassBox(p.w, h, d.t), this.glassMat);
        place(m, p, ease, h); g.add(m);
        if (!p.shape && p.yb < 0.05 && p.yb > -0.01) {
          const cs = new THREE.Mesh(new THREE.PlaneGeometry(p.w + 0.06, 0.16), this.contactMat);
          cs.rotation.order = 'YXZ'; cs.rotation.set(-P2, p.ry, 0);
          cs.position.set(p.cx, 0.003, p.cz); cs.renderOrder = 1; g.add(cs);
        }
        const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), this.edgeMat);
        e.position.copy(m.position); e.rotation.copy(m.rotation); e.scale.copy(m.scale); g.add(e);
      });
    }
    // hardware drops in
    const hp = d.hwP;
    if (hp > 0.001) {
      const off = Math.pow(1 - hp, 3) * 0.35;
      L.hw.forEach(h => {
        let geo;
        if (h.k === 'box') geo = new THREE.BoxGeometry(...h.s);
        else { geo = new THREE.CylinderGeometry(h.r, h.r, h.len, 20); if (h.axis === 'x') geo.rotateZ(P2); if (h.axis === 'z') geo.rotateX(P2); }
        if (h.rz) geo.rotateZ(h.rz);
        const m = new THREE.Mesh(geo, this.metalMat);
        m.position.set(h.p[0], h.p[1] + off, h.p[2]); m.rotation.y = h.ry || 0;
        m.castShadow = true; g.add(m);
      });
    }
    if (L.mirror) this._mirror(L.mirror, d, g, ease);
    this.lights.mirror.intensity = L.mirror ? 7 * d.ledP * ease : 0;
  }

  _mirror(M, d, g, ease) {
    const grp = new THREE.Group(); grp.position.set(M.cx, M.cy, M.z); g.add(grp);
    const pts = shapePts(M.kind, M.w, M.h);
    if (d.glassP < 0.999) {
      const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(p.x, p.y, 0))), this.ghostLine);
      grp.add(line);
    }
    if (d.glassP <= 0.001) return;
    grp.scale.set(ease, ease, 1);
    const shape = new THREE.Shape(pts);
    if (!this.reflector) {
      const res = this.thumb ? 768 : 1536;
      this.reflector = new Reflector(new THREE.PlaneGeometry(1, 1), { textureWidth: res, textureHeight: res, clipBias: 0.003, color: MIRROR_TONES.silver });
    }
    const rf = this.reflector;
    if (rf.geometry) rf.geometry.dispose();
    rf.geometry = new THREE.ShapeGeometry(shape, 24);
    rf.material.uniforms.color.value.copy(this.mirrorTone);
    grp.add(rf);
    // glass edge behind the silvered face
    const edge = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: d.t, bevelEnabled: false, curveSegments: 24 }), this.mirrorEdgeMat);
    edge.position.z = -d.t - 0.0006; grp.add(edge);
    // antique patina
    const am = this.lazy('antique');
    if (am.opacity > 0.01) {
      const ag = new THREE.ShapeGeometry(shape, 24), uv = ag.attributes.uv, pa = ag.attributes.position;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, pa.getX(i) / M.w + 0.5, pa.getY(i) / M.h + 0.5);
      const ov = new THREE.Mesh(ag, am); ov.position.z = 0.0008; grp.add(ov);
    }
    // LED backlight: glowing rim behind the mirror + light spilling onto the wall
    if (d.ledP > 0.01) {
      const halo = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(shapePts(M.kind, M.w + 0.035, M.h + 0.035)), 24), this.haloMat);
      halo.position.z = -0.012; grp.add(halo);
      const ml = this.lights.mirror;
      ml.width = M.w * 0.9; ml.height = M.h * 0.9;
      ml.position.set(M.cx, M.cy, M.z - 0.005); ml.lookAt(M.cx, M.cy, -1);
    }
    // metal frame
    if (d.hwP > 0.01) {
      const f = 0.022, outer = new THREE.Shape(shapePts(M.kind, M.w + f * 2, M.h + f * 2));
      outer.holes.push(new THREE.Path(shapePts(M.kind, M.w, M.h)));
      const fg = new THREE.Mesh(new THREE.ExtrudeGeometry(outer, { depth: 0.028, bevelEnabled: false, curveSegments: 24 }), this.metalMat);
      fg.position.z = -0.02; fg.castShadow = true; grp.add(fg);
    }
  }

  /* camera framing for the current product/type */
  frame(instant) {
    const L = this.layout || LAYOUTS[this.disp.product](this._ctx());
    const c = L.cam, tgt = new THREE.Vector3(...c.tgt);
    const pos = new THREE.Vector3(tgt.x + c.dist * Math.sin(c.pol) * Math.sin(c.az), tgt.y + c.dist * Math.cos(c.pol), tgt.z + c.dist * Math.sin(c.pol) * Math.cos(c.az));
    this._clamp(pos);
    if (instant || !this.controls) { this.camera.position.copy(pos); if (this.controls) this.controls.target.copy(tgt); this.camera.lookAt(tgt); this._camGoal = null; }
    else this._camGoal = { pos, tgt };
  }
  _clamp(p) {
    const b = this.bounds;
    p.x = Math.min(b.x[1], Math.max(b.x[0], p.x)); p.y = Math.min(b.y[1], Math.max(b.y[0], p.y)); p.z = Math.min(b.z[1], Math.max(b.z[0], p.z));
  }

  /* switch product + type; state = extra discrete choices (door, placement, ...) */
  setProduct(product, type, state = {}) {
    Object.assign(this.target, DEFAULTS[product], { product, type }, state);
    const sz = sizeRange(product, type, this.target);
    this.target.w = sz.w[2] / 100; this.target.h = sz.h[2] / 100;
    Object.assign(this.disp, this.target);
    this.roomKey = '';
    this.mirrorTone.set(MIRROR_TONES[this.target.tone] || MIRROR_TONES.silver);
    this._cabin();
    this.frame(true);
    this.dirty = true;
  }
  /* legacy helper used by older pages */
  setType(type, instant) { this.setProduct('shower', type); }

  /* partial update; numbers animate, choices switch */
  set(p) {
    Object.assign(this.target, p);
    ['type', 'door', 'placement', 'rail', 'frame', 'temp', 'product'].forEach(k => { if (k in p) this.disp[k] = p[k]; });
    if ('placement' in p) this._camGoalNext = true;
    this.dirty = true;
  }
  snap() { Object.assign(this.disp, this.target); this._applyLooks(1); this._cabin(); this.dirty = false; }

  _applyLooks(k) {
    const T = this.target;
    const G = GLASS_LOOKS[T.look] || GLASS_LOOKS.clear, m = this.glassMat;
    m.color.lerp(new THREE.Color(G.color), k);
    m.attenuationColor.lerp(new THREE.Color(G.att), k);
    m.attenuationDistance = Math.exp(lerp(Math.log(m.attenuationDistance), Math.log(G.dist), k));
    m.roughness = lerp(m.roughness, G.rough, k);
    m.transmission = lerp(m.transmission, G.trans, k);
    const ns = lerp(m.normalScale.x, G.flute * 0.55, k); m.normalScale.set(ns, ns);
    m.thickness = Math.min(this.disp.t, 0.012);
    const F = FINISH_LOOKS[T.finish] || FINISH_LOOKS.chrome, h = this.metalMat;
    h.color.lerp(new THREE.Color(F.color), k);
    h.metalness = lerp(h.metalness, F.metal, k);
    h.roughness = lerp(h.roughness, F.rough, k);
    h.opacity = Math.min(1, this.disp.hwP * 1.4);
    h.transparent = h.opacity < 0.999;
    // mirror tone, patina and LED colour
    this.mirrorTone.lerp(new THREE.Color(MIRROR_TONES[T.tone] || MIRROR_TONES.silver), k);
    if (this.reflector) this.reflector.material.uniforms.color.value.copy(this.mirrorTone);
    if (this._lazy.antique) this._lazy.antique.opacity = lerp(this._lazy.antique.opacity, T.tone === 'antique' ? 0.9 : 0, k);
    else if (T.tone === 'antique') this.lazy('antique');
    const lc = new THREE.Color(LED_TEMPS[T.temp] || LED_TEMPS.warm);
    this.haloMat.emissive.lerp(lc, k); this.haloMat.emissiveIntensity = 10 * this.disp.ledP;
    this.lights.mirror.color.lerp(lc, k);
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
    ['glassP', 'hwP', 'ledP'].forEach(k => { if (Math.abs(d[k] - t[k]) > 0.002) { d[k] += Math.sign(t[k] - d[k]) * Math.min(Math.abs(t[k] - d[k]), 0.028); moving = true; } else d[k] = t[k]; });
    this._applyLooks(0.12);
    if (moving || this.dirty) {
      const prevRoom = this.roomKey;
      this._cabin(); this.dirty = false;
      if (this.roomKey !== prevRoom || this._camGoalNext) { this.frame(); this._camGoalNext = false; }
      else if (moving && this.autoFrame) this.frame();
    }
    if (this._camGoal && this.controls) {
      this.camera.position.lerp(this._camGoal.pos, 0.07); this.controls.target.lerp(this._camGoal.tgt, 0.07);
      if (this.camera.position.distanceTo(this._camGoal.pos) < 0.01) this._camGoal = null;
    }
    if (this.controls) { this.controls.update(); this._clamp(this.camera.position); }
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera);
    if (this.onFrame) this.onFrame();
  }

  start() { this.resize(); this.renderer.setAnimationLoop(() => this.tick()); }
  stop() { this.renderer.setAnimationLoop(null); }

  /* screen positions of the width/height label anchors */
  labelPoints() {
    const L = this.layout; if (!L || !L.labels) return null;
    const d = this.disp;
    const proj = (a) => { const q = new THREE.Vector3(...a).project(this.camera); return { x: (q.x * .5 + .5) * this.canvas.clientWidth, y: (-q.y * .5 + .5) * this.canvas.clientHeight, vis: q.z < 1 }; };
    return { w: proj(L.labels.w), h: proj(L.labels.h), wv: Math.round(d.w * 100), hv: Math.round(d.h * 100) };
  }
}
export { Studio as ShowerStudio };

/* one still per type for the products page (finished product, default choices) */
const THUMB_STATE = {
  shower: { glassP: 1, hwP: 1 },
  partition: { glassP: 1, hwP: 1, door: 'swing' },
  mirror: { glassP: 1, hwP: 0, ledP: 1, tone: 'silver' },
  railing: { glassP: 1, hwP: 1, placement: 'stair', rail: 'round' },
};
export async function renderThumbnails(product = 'shower', types = TYPES[product], size = 520) {
  if (Array.isArray(product)) { types = product; product = 'shower'; }       // old signature
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  canvas.style.cssText = `width:${size}px;height:${size}px;position:fixed;left:-9999px;top:0`;
  document.body.appendChild(canvas);
  const st = new Studio(canvas, { thumb: true });
  st.renderer.setSize(size, size, false);
  st.camera.aspect = 1; st.camera.fov = 46; st.camera.updateProjectionMatrix();
  const out = {};
  for (const type of types) {
    st.setProduct(product, type);
    st.set({ ...THUMB_STATE[product], ...(product === 'mirror' && type === 'arch' ? { hwP: 1, finish: 'black' } : {}) });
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
