/* GLASS STUDIO — shared looks, procedural textures and materials of the 3D studio.
   Textures are drawn with canvas strokes and small upscaled tiles instead of per-pixel loops:
   the whole set for one scene takes well under a tenth of a second. */
import * as THREE from 'three';

/* glass colours: tint + absorption + roughness (satin); edge = colour of the polished cut edge.
   The fluted surface is a separate choice (state.flute). */
export const GLASS_LOOKS = {
  clear: { color: '#ffffff', att: '#cfe9e2', dist: 0.45,  rough: 0.0,  trans: 1,    edge: '#86c9ba' },
  black: { color: '#7b7e82', att: '#1c1d1f', dist: 0.045, rough: 0.02, trans: 1,    edge: '#2b3134' },
  brown: { color: '#c09d7c', att: '#5a3a22', dist: 0.03,  rough: 0.02, trans: 1,    edge: '#7a5331' },
  satin: { color: '#f4f7f7', att: '#e6eded', dist: 0.6,   rough: 0.34, trans: 1,    edge: '#b5dad1' },
  green: { color: '#b5dcc7', att: '#2c6a4c', dist: 0.035, rough: 0.02, trans: 1,    edge: '#2f8a62' },
  blue:  { color: '#b6cdee', att: '#21508e', dist: 0.035, rough: 0.02, trans: 1,    edge: '#2f69b4' },
  white: { color: '#f2f2ef', att: '#ffffff', dist: 1,     rough: 0.26, trans: 0.22, edge: '#e4efec' },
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

export function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
export const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

/* ---------------- building blocks ---------------- */
/* soft tileable clouds: a few random greys blown up in two smooth steps, multiplied over what is there */
export function clouds(g, px, cells, r, k, mode = 'overlay') {
  const m = 2, n = cells + m * 2, v = Array.from({ length: cells * cells }, () => 128 + (r() - 0.5) * 255 * k | 0);
  const [a, ag] = cv(n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const q = v[((j - m + cells) % cells) * cells + (i - m + cells) % cells];
    ag.fillStyle = `rgb(${q},${q},${q})`; ag.fillRect(i, j, 1, 1);
  }
  const [b, bg] = cv(n * 4); bg.imageSmoothingQuality = 'high'; bg.drawImage(a, 0, 0, n * 4, n * 4);
  g.save(); g.globalCompositeOperation = mode; g.imageSmoothingQuality = 'high';
  g.drawImage(b, m * 4, m * 4, cells * 4, cells * 4, 0, 0, px, px); g.restore();
}
/* fine grain: one small random tile repeated over the surface */
function grain(g, px, r, k, n = 128) {
  const [c, cg] = cv(n), d = cg.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { const q = 128 + (r() - 0.5) * 255 * k; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = q; d.data[i * 4 + 3] = 255; }
  cg.putImageData(d, 0, 0);
  g.save(); g.globalCompositeOperation = 'overlay'; g.fillStyle = g.createPattern(c, 'repeat'); g.fillRect(0, 0, px, px); g.restore();
}
/* crackle web: a jittered honeycomb of hairlines with gaps, dead ends and splinters. Tileable. */
export function web(g, px, { rows, r, color, width = 1, alpha = 0.5, keep = 0.75, jitter = 0.95, bend = 0.22, spurs = 0.35 }) {
  const R = Math.round(rows / 2) * 2, C = Math.round(rows * 0.87) * 2, P = [];     // both even, so the brick pattern wraps
  for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) P.push([(i + 0.5 + (r() - 0.5) * jitter) / C * px, (j + 0.5 + (r() - 0.5) * jitter) / R * px]);
  const at = (i, j) => { const p = P[((j + R) % R) * C + (i + C) % C]; return [p[0] + Math.floor(i / C) * px, p[1] + Math.floor(j / R) * px]; };
  const vis = Array.from({ length: 25 }, () => r());                         // some areas stay almost plain
  const seg = (a, b, w, al) => {
    const mx = (a[0] + b[0]) / 2 + (r() - 0.5) * bend * (b[1] - a[1] + 6), my = (a[1] + b[1]) / 2 + (r() - 0.5) * bend * (b[0] - a[0] + 6);
    g.lineWidth = w; g.globalAlpha = al;
    for (const ox of [0, -px]) for (const oy of [0, -px]) {
      if (Math.max(a[0], b[0]) + ox < -4 || Math.max(a[1], b[1]) + oy < -4) continue;
      g.beginPath(); g.moveTo(a[0] + ox, a[1] + oy); g.quadraticCurveTo(mx + ox, my + oy, b[0] + ox, b[1] + oy); g.stroke();
    }
  };
  g.save(); g.strokeStyle = color; g.lineCap = 'round';
  for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) {
    const a = at(i, j), v = vis[(Math.floor(a[1] / px * 5) % 5) * 5 + Math.floor(a[0] / px * 5) % 5];
    const nb = [at(i + 1, j)]; if ((i + j) % 2 === 0) nb.push(at(i, j + 1));
    nb.forEach(b => {
      if (r() > keep * (0.55 + v * 0.7)) return;
      const k = 0.35 + r() * 0.65, al = alpha * k * (0.35 + v * 0.9);
      seg(a, b, width * (0.55 + r() * 0.75), Math.min(1, al));
      if (r() < spurs) {                                                     // a short splinter leaving the vein
        const t = 0.25 + r() * 0.5, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], l = px / R * (0.3 + r() * 0.5), an = r() * 6.28;
        seg(q, [q[0] + Math.cos(an) * l, q[1] + Math.sin(an) * l], width * 0.55, al * 0.7);
      }
    });
  }
  g.restore();
}

/* ---------------- surfaces ---------------- */
function canvasTex(c, region, color, aniso) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (region) t.repeat.set(1 / region[0], 1 / region[1]);
  t.anisotropy = aniso;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const rgb = (a) => `rgb(${a.join()})`;

/* veined stone tiles as in the brand photos. Returns the colour map and a data map
   (red = height for the bump map, green = roughness), so two textures cover all three inputs. */
function stoneTiles({ px, tilesX, tilesY, base, vein, grout, rough, seed, rows = 20, alpha = 0.42 }) {
  const r = rng(seed), [slab, s] = cv(px);
  s.fillStyle = rgb(base); s.fillRect(0, 0, px, px);
  clouds(s, px, 4, r, 0.2); clouds(s, px, 11, r, 0.16); clouds(s, px, 34, r, 0.12);
  web(s, px, { rows: rows * 1.9, r, color: rgb(vein), width: px / 1500, alpha: alpha * 0.5, keep: 0.42, spurs: 0.2 });
  web(s, px, { rows, r, color: rgb(vein), width: px / 1000, alpha, keep: 0.72 });
  grain(s, px, r, 0.1);
  // cut every tile from another part of the slab, so the veins break at the joints
  const [c, g] = cv(px), pat = g.createPattern(slab, 'repeat'), tw = px / tilesX, th = px / tilesY;
  const [m, h] = cv(px >> 1), q = m.width / px;
  for (let j = 0; j < tilesY; j++) for (let i = 0; i < tilesX; i++) {
    const x = i * tw, y = j * th, tone = (r() - 0.5) * 0.14;
    g.save(); g.beginPath(); g.rect(x, y, tw, th); g.clip();
    g.translate(x + r() * px, y + r() * px); g.rotate(r() < 0.5 ? 0 : Math.PI);
    g.fillStyle = pat; g.fillRect(-px * 2, -px * 2, px * 4, px * 4); g.restore();
    g.fillStyle = tone > 0 ? `rgba(255,244,230,${tone * 0.35})` : `rgba(0,0,0,${-tone})`; g.fillRect(x, y, tw, th);
    h.fillStyle = `rgb(225,${rough + (r() - 0.5) * 14 | 0},0)`; h.fillRect(x * q, y * q, tw * q, th * q);
  }
  const gw = px * 0.0021;
  const joint = (x, y, w, hh, vert) => {
    g.fillStyle = grout; g.fillRect(x, y, w, hh);
    g.fillStyle = 'rgba(255,250,240,.05)'; if (vert) g.fillRect(x + w, y, 1.2, hh); else g.fillRect(x, y + hh, w, 1.2);
    h.fillStyle = 'rgb(0,245,0)'; h.fillRect(x * q, y * q, w * q, hh * q);
  };
  for (let i = 0; i <= tilesX; i++) joint(i * tw - gw / 2, 0, gw, px, true);
  for (let j = 0; j <= tilesY; j++) joint(0, j * th - gw / 2, px, gw, false);
  return [c, m];
}
/* microcement / plaster with faint trowel strokes */
function plasterCanvas({ px = 512, base, seed }) {
  const r = rng(seed), [c, g] = cv(px);
  g.fillStyle = rgb(base); g.fillRect(0, 0, px, px);
  clouds(g, px, 3, r, 0.16); clouds(g, px, 8, r, 0.14); clouds(g, px, 21, r, 0.09);
  g.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const x = r() * px, y = r() * px, l = 40 + r() * 150, a = r() * 6.28, w = 14 + r() * 34;
    g.strokeStyle = r() < 0.5 ? 'rgba(255,248,238,.013)' : 'rgba(0,0,0,.02)'; g.lineWidth = w;
    for (const ox of [-px, 0, px]) for (const oy of [-px, 0, px]) { g.beginPath(); g.arc(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l, l, a + 2.4, a + 3.8); g.stroke(); }
  }
  grain(g, px, r, 0.1);
  return c;
}
/* ---------------- light and shadow cards ----------------
   Glass panes only refract OPAQUE objects, so soft shadows and glows must not be `transparent`:
   shadows multiply what lies beneath (map white → dark), glows add to it (map black → light). */
const memo = {};
function rampTex(kind) {
  if (memo[kind]) return memo[kind];
  const wide = kind === 'spot' || kind === 'pool' || kind === 'pad', [c, g] = cv(wide ? 128 : 4, 128), q = (v) => { v = Math.round(v * 255); return `rgb(${v},${v},${v})`; };
  const ease = (x) => x * x * (3 - 2 * x);
  if (wide) {
    const d = g.createImageData(128, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
      const u = Math.abs(x - 63.5) / 63.5, v = Math.abs(y - 63.5) / 63.5;
      const k = kind === 'pad' ? ease(1 - Math.min(1, u)) * ease(1 - Math.min(1, v)) : Math.pow(Math.max(0, 1 - Math.hypot(u, v)), kind === 'pool' ? 2.1 : 1.5);
      const i = (y * 128 + x) * 4, o = (kind === 'pool' ? k : 1 - k) * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = o; d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
  } else {
    const gr = g.createLinearGradient(0, 0, 0, 128);
    for (let i = 0; i <= 16; i++) { const x = i / 16; gr.addColorStop(x, q(kind === 'edge' ? 1 - Math.pow(1 - x, 2.4) : 1 - ease(1 - Math.abs(x * 2 - 1)))); }   // dark at v = 1
    g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
  }
  return (memo[kind] = new THREE.CanvasTexture(c));
}
/* strength 0..1: how much light the darkest point loses */
export function shadowMat(kind = 'edge', strength = 0.6) {
  const m = new THREE.MeshBasicMaterial({ map: rampTex(kind), blending: THREE.MultiplyBlending, depthWrite: false, toneMapped: false });
  m.onBeforeCompile = (s) => {
    s.uniforms.uK = m.userData.k;
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uK;\nvoid main() {').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(vec3(1.0), diffuseColor.rgb, uK);');
  };
  m.userData.k = { value: strength };
  return m;
}
export function glowMat(color, k = 1, map = rampTex('pool')) {
  return new THREE.MeshBasicMaterial({ map, color: new THREE.Color(color).multiplyScalar(k), blending: THREE.AdditiveBlending, depthWrite: false });
}

/* ---------------- special effects ---------------- */
/* vertical flutes, ~2.8 cm pitch when the texture repeats 36 times per metre */
export function fluteNormal() {
  const [c, g] = cv(64, 4), d = g.createImageData(64, 4);
  for (let x = 0; x < 64; x++) {
    const nx = -Math.cos(x / 64 * Math.PI * 2) * 0.85, nz = Math.sqrt(1 - nx * nx);
    for (let y = 0; y < 4; y++) { const i = (y * 64 + x) * 4; d.data[i] = (nx * 0.5 + 0.5) * 255; d.data[i + 1] = 128; d.data[i + 2] = nz * 255; d.data[i + 3] = 255; }
  }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(36, 1);
  return t;
}
/* ---------------- shared materials, each created on first use ----------------
   Map scale: 1 UV unit = 1 metre (see worldUV), stone repeats every 2.4 m. */
export function makeMats({ aniso = 4, low = false } = {}) {
  const S = (o) => new THREE.MeshStandardMaterial(o);
  const stone = (o, extra) => {
    const [map, data] = stoneTiles({ px: low ? 1024 : 1536, ...o }), R = [2.4, 2.4], d = canvasTex(data, R, 0, aniso);
    return S({ map: canvasTex(map, R, 1, aniso), roughnessMap: d, bumpMap: d, bumpScale: 0.9, roughness: 1, ...extra });
  };
  const make = {
    stoneWall: () => stone({ tilesX: 4, tilesY: 4, base: [82, 79, 76], vein: [212, 205, 196], grout: '#34312e', rough: 128, seed: 7 }, { envMapIntensity: 0.55 }),
    stoneFloor: () => stone({ tilesX: 4, tilesY: 4, base: [62, 60, 58], vein: [172, 166, 158], grout: '#211f1e', rough: 84, seed: 21, alpha: 0.26 }, { envMapIntensity: 0.85 }),
    plaster: () => S({ map: canvasTex(plasterCanvas({ base: [90, 86, 81], seed: 4 }), [2, 2], 1, aniso), roughness: 0.88 }),
    ceiling: () => S({ color: '#2a2826', roughness: 0.92 }),
    black: () => S({ color: '#141415', metalness: 0.4, roughness: 0.5 }),
    alu: () => S({ color: '#9a9da1', metalness: 1, roughness: 0.35 }),
    steel: () => S({ color: '#bfc2c6', metalness: 1, roughness: 0.25 }),
    rubber: () => S({ color: '#0b0b0c', roughness: 0.78 }),
    ceramic: () => S({ color: '#d9d6d0', roughness: 0.13, envMapIntensity: 1.2 }),
    led: () => S({ color: '#000', emissive: '#ffcf96', emissiveIntensity: 9 }),
    lamp: () => S({ color: '#000', emissive: '#fff1dc', emissiveIntensity: 7 }),
  }, got = {}, out = {};
  Object.keys(make).forEach(k => Object.defineProperty(out, k, { enumerable: true, get: () => got[k] ??= make[k]() }));
  return out;
}

/* ---------------- geometry helpers ---------------- */
/* several geometries with the same attributes become one, always indexed */
export function merge(list) {
  const out = new THREE.BufferGeometry(), count = (g) => g.attributes.position.count, total = list.reduce((n, g) => n + count(g), 0), idx = [];
  Object.keys(list[0].attributes).forEach(k => {
    const size = list[0].attributes[k].itemSize, all = new Float32Array(total * size); let o = 0;
    list.forEach(g => { all.set(g.attributes[k].array, o); o += count(g) * size; });
    out.setAttribute(k, new THREE.BufferAttribute(all, size));
  });
  let base = 0;
  list.forEach(g => { const n = count(g); if (g.index) for (const i of g.index.array) idx.push(base + i); else for (let i = 0; i < n; i++) idx.push(base + i); base += n; });
  out.setIndex(idx); return out;
}
/* world-space UVs so tiles run continuously across separate meshes */
export function worldUV(geo) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
    if (nx > 0.5) uv.setXY(i, p.getZ(i), p.getY(i));
    else if (ny > 0.5) uv.setXY(i, p.getX(i), p.getZ(i));
    else uv.setXY(i, p.getX(i), p.getY(i));
  }
  uv.needsUpdate = true;
  return geo;
}
export function boxAt(x0, x1, y0, y1, z0, z1) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return worldUV(g);
}

/* what metal and glass reflect indoors: a dark warm room with a few crisp light shapes. Baked once with PMREM. */
export function interiorEnv() {
  const s = new THREE.Scene();
  const basic = (c, k = 1, side = THREE.DoubleSide) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side });
  const card = (w, h, p, look, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(...p); m.lookAt(...look); s.add(m); };
  // side walls fade from lit ceiling edge to dark floor, so vertical metal gets a soft gradient
  const [c, g] = cv(4, 128), gr = g.createLinearGradient(0, 0, 0, 128);
  [[0, '#b9b6b3'], [0.22, '#94918f'], [0.6, '#5c5a59'], [1, '#343332']].forEach(([o, col]) => gr.addColorStop(o, col));
  g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const wall = new THREE.MeshBasicMaterial({ map, side: THREE.BackSide });
  s.add(new THREE.Mesh(new THREE.BoxGeometry(12, 7, 12), [wall, wall, basic('#6a6765', 1, THREE.BackSide), basic('#2b2928', 1, THREE.BackSide), wall, wall]));
  const O = [0, 0, 0], down = (x, z) => [x, -9, z + 0.001];
  [[-2.6, -1.6], [0, -1.6], [2.6, -1.6], [-2.6, 1.8], [0, 1.8], [2.6, 1.8]].forEach(([x, z]) => card(0.7, 0.7, [x, 3.3, z], down(x, z), basic('#ffeedd', 24)));   // downlights
  card(7, 0.16, [0, 3.2, -5.2], [0, 0, -4], basic('#ffe3c4', 16));                                                                                              // ceiling cove
  card(1.5, 4.2, [-5.6, 0.5, 2.2], O, basic('#dfe9f5', 4.2));                                                                                                    // tall soft window
  card(0.5, 4.6, [5.6, 0.3, 1.2], O, basic('#fff0dc', 7)); card(0.12, 4.6, [5.5, 0.3, 2.1], O, basic('#fff0dc', 7));                                               // strip lights
  card(3.2, 1.4, [1.6, 0.9, 5.7], O, basic('#fff2e2', 1.8));
  return s;
}
