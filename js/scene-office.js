/* GLASS STUDIO — the meeting room behind the glass partitions, at blue hour (metres, y up). The partition stands on
   z = 3.2, in front of it is the darker lobby. Nothing is `transparent`: it would vanish behind the glass.
   Recessed lamps, LED strips and the evening sky are baked into a small light map (rgb = light, a = occlusion);
   the pooled lamps add shadows and highlights. The city is real geometry, so it shifts as the visitor moves. */
import * as THREE from 'three';
import { rng, merge } from './materials3d.js';
import { P2, lerp, clamp, ss, tex, lathe } from './props-base.js';
import { chair } from './props-office.js';
import { dracaena, shrub } from './props-green.js';

const W = 7, D = 10, H = 3.3;                                // whole space; the partition line is z = 3.2
const WIN = { x0: 0.98, x1: 5.22, y0: 0.5, y1: 2.92, d: 0.26 };
const SLAT = { z0: 0.95, z1: 2.93 };                         // media wall on x = 0
const TV = { z0: 0.98, z1: 2.36, y0: 1.08, y1: 1.86, x: 0.09 };
const DECK = { z0: 1.0, z1: 2.86, y0: 0.44, y1: 0.62, x: 0.36 };   // floating console below the screen
const TAB = { x0: 0.95, x1: 4.75, z0: 0.98, z1: 1.98, y: 0.74 };
const SHELF = { x0: 5.54, x1: 6.84, d: 0.27, y: [0.42, 0.92, 1.42, 1.92, 2.42] };
const PEND = { x0: 1.35, x1: 4.35, y: 2.44, z: 1.48 };
const PIN = { z0: 0.62, z1: 2.52, y0: 0.95, y1: 2.1 };       // pin board on x = W

/* ---------------- baked light ----------------
   Panels of one atlas: at = corner, n = texels, s = metres, uv = which two coordinates,
   lit(u, v) -> [lamps, LED, evening sky, occlusion] */
const LM = 256;
const spot = (du, y) => {                                    // ceiling lamp, o metres off the wall
  const o = 0.38, h = H - y, r2 = o * o + h * h + du * du, r = Math.sqrt(r2);
  return ss(0.6, 0.98, h / r) * o / (r * r2);
};
const within = (u, a, b, s) => ss(a - s, a + s, u) * (1 - ss(b - s, b + s, u));
const strip = (u, a, b, d, r) => d < 0 ? 0 : within(u, a, b, 0.12) / (1 + (d / r) ** 1.5);
const corner = (d, k = 0.42, r = 0.16) => 1 - k * Math.exp(-Math.max(0, d) / r);
const sky = (x, y, z, nx, ny) => [1.5, 2.55, 3.65, 4.7].reduce((s, X) => {      // the window as four soft sources
  const dx = X - x, dy = 1.7 - y; return s + Math.max(0, nx * dx + ny * dy) * z / (dx * dx + dy * dy + z * z + 0.1) ** 1.7;
}, 0);
const spots = (u, y, list) => list.reduce((s, [at, k]) => s + k * spot(u - at, y), 0);
const PAN = {
  left: { at: [0, 0], n: [120, 60], s: [D, H], uv: [2, 1], lit: (z, y) => {
    const m = z < 3.15 ? 1 : 0, e = corner(y) * corner(H - y, 0.3);
    return [spots(z, y, m ? [[0.42, 3.4]] : [[3.86, 2.6], [4.95, 3.4], [6.9, 1.8], [8.8, 1.6]]), m && (3.6 * strip(z, SLAT.z0, SLAT.z1, 3.27 - y, 0.34) + 2.6 * strip(z, DECK.z0, DECK.z1, DECK.y0 - y, 0.16)), m && 0.5 * sky(0, y, z, 1, 0), m ? e * corner(z) : e];
  } },
  right: { at: [0, 66], n: [120, 60], s: [D, H], uv: [2, 1], lit: (z, y) =>
    [spots(z, y, z < 3.15 ? [[0.95, 3.2], [2.2, 3.2]] : [[4.3, 1.8], [5.9, 1.8], [7.5, 1.8]]), 0, 0, corner(z) * corner(y) * corner(H - y, 0.3)],
  },
  back: { at: [0, 132], n: [100, 66], s: [W, H], uv: [0, 1], lit: (x, y) =>
    [spots(x, y, [[0.42, 3.4]]), SHELF.y.reduce((s, b) => y < b && b - y < 0.5 ? s + 2.6 * strip(x, SHELF.x0, SHELF.x1, b - 0.02 - y, 0.13) : s, 0), 0, corner(x) * corner(W - x) * corner(y) * corner(H - y, 0.3)],
  },
  top: { at: [0, 198], n: [80, 40], s: [W, 3.1], uv: [0, 2], lit: (x, z) =>
    [0.75 / (1 + (Math.hypot(Math.max(0, PEND.x0 - x, x - PEND.x1), z - PEND.z) / 0.55) ** 2), 1.2 * strip(z, SLAT.z0, SLAT.z1, x, 0.12), 0.35 * sky(x, H, z, 0, -1), corner(x) * corner(W - x) * corner(z)],
  },
  floor: { at: [144, 0], n: [40, 56], s: [W, D], uv: [0, 2], lit: (x, z) => {
    const under = (o, x0, x1, k) => 1 - k * within(x, x0, x1, 0.25) * within(z, o.z0, o.z1, 0.25), table = under(TAB, TAB.x0, TAB.x1, 0.5);
    // polished stone carries the blue further into the lobby than plain falloff would
    return [0, 1.6 * strip(z, DECK.z0, DECK.z1, x, 0.2), (9 + 4 * z) * sky(x, 0, z, 0, 1) * within(x, 1.4, 5.5, 1.3) * (1 - ss(3, 7, z)) * table, corner(x, 0.6, 0.2) * corner(W - x, 0.6, 0.2) * corner(z, 0.6, 0.2) * table * under(DECK, -1, DECK.x, 0.3)];
  } },
};
const COL = [[1, 0.8, 0.58], [1, 0.66, 0.36], [0.2, 0.42, 1]];
const lightTex = kit => kit.own('office:light', () => {
  const d = new Uint16Array(LM * LM * 4), half = THREE.DataUtils.toHalfFloat;
  for (let i = 3; i < d.length; i += 4) d[i] = 15360;        // 1 as a half float
  Object.values(PAN).forEach(({ at, n, s, lit }) => {
    for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
      const e = lit(i / (n[0] - 1) * s[0], j / (n[1] - 1) * s[1]), k = ((at[1] + j) * LM + at[0] + i) * 4;
      for (let c = 0; c < 3; c++) d[k + c] = half(e[0] * COL[0][c] + e[1] * COL[1][c] + e[2] * COL[2][c]);
      d[k + 3] = half(e[3]);
    }
  });
  const t = new THREE.DataTexture(d, LM, LM, THREE.RGBAFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.channel = 1; t.needsUpdate = true;
  return t;
});

/* ---------------- textures ---------------- */
const paint = (name, w, h, draw, size) => kit => kit.own('office:tex:' + name, () => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = tex(kit, c); if (size) t.repeat.set(1 / size, w / h / size); return t;
});
/* walnut veneer, grain along u, 8 leaves of 15 cm */
const woodTex = paint('wood', 768, 384, (g, w, h) => {
  const r = rng(17), n = 8, q = h / n;
  for (let j = 0; j < n; j++) {
    const t = r(), y0 = j * q, f = r() * 6.28, cx = lerp(0.2, 0.8, r()) * w;
    g.save(); g.beginPath(); g.rect(0, y0, w, q); g.clip();
    g.fillStyle = `rgb(${118 + t * 22 | 0},${84 + t * 16 | 0},${58 + t * 11 | 0})`; g.fillRect(0, y0, w, q);
    for (let k = 0; k < 30; k++) {                           // fibres bow around a flame
      const y = y0 + (k + r()) / 30 * q, dark = r() < 0.6, bow = (y - y0 - q / 2) * 0.55;
      g.strokeStyle = `rgba(${dark ? '46,27,15' : '188,142,100'},${0.05 + r() * (dark ? 0.24 : 0.14)})`; g.lineWidth = 0.4 + r() * r() * 2.3;
      g.beginPath(); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x / w * 6.2832 + f) * 4 + bow * Math.exp(-(((x - cx) / w / 0.13) ** 2))); g.stroke();
    }
    g.restore(); g.fillStyle = 'rgba(24,13,7,.5)'; g.fillRect(0, y0, w, 1);
  }
}, 2.4);
/* drawing and text page; the lower right corner stays white for all that is only painted */
const WHITE = [0.95, 0.05, 0.95, 0.05], PLAN = [0, 0.3, 0.5, 1], PAGE = [0.5, 0.3, 1, 1];
const printTex = paint('print', 256, 256, (g, w) => {
  const r = rng(29); g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); g.strokeStyle = g.fillStyle = 'rgba(40,44,50,.8)';
  [[4, 6, 120, 166, 0.7], [16, 24, 92, 92, 2.5], [16, 70, 50, 46, 2], [66, 24, 42, 34, 2], [74, 136, 44, 28, 0.7]].forEach(([x, y, a, b, l]) => { g.lineWidth = l; g.strokeRect(x, y, a, b); });
  for (let i = 0; i < 16; i++) g.fillRect(142, 38 + i * 8, (i % 6 === 5 ? 40 : 86) + r() * 12, 2);
});
/* wall screen (top), laptop (bottom left) */
const screenTex = paint('screen', 512, 512, (g, w) => {
  const box = (c, x, y, a, b) => { g.fillStyle = c; g.fillRect(x, y, a, b); }, ink = '#8a9296', gold = '#ffba6e';
  box('#161a1d', 0, 0, w, 288); g.strokeStyle = ink; g.lineWidth = 1.8;
  for (let i = 0; i < 5; i++) g.strokeRect(150 + i * 62, 74, 62, 142);
  g.strokeStyle = gold; box('#33302a', 274, 74, 62, 142); g.strokeRect(274, 74, 62, 142); box(ink, 130, 216, 356, 1);
  g.font = '600 19px Arial'; g.fillStyle = '#e9eef0'; g.fillText('GLASS', 30, 48); g.fillStyle = gold; g.fillText('STUDIO', 30, 70);
  for (let i = 0; i < 7; i++) box(ink, 30, 118 + i * 15, 84 - i * 17 % 30, 3);
  box('#e8ebee', 0, 300, 256, 160); box('#2b3138', 0, 300, 46, 160);
  for (let i = 0; i < 6; i++) box(i % 3 > 1 ? '#d8a56c' : '#a9bdca', 56 + (i % 3) * 65, 332 + (i / 3 | 0) * 62, 58, 52);
});

/* ---------------- materials ----------------
   lit surfaces: vertex colours, light map, and its alpha as ambient occlusion */
const baked = (kit, name, make) => kit.own('office:' + name, () => {
  const m = make(); m.vertexColors = true; m.lightMap = lightTex(kit);
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= texture2D(lightMap, vLightMapUv).a;'); };
  return m;
});
const matt = (map, roughness) => () => new THREE.MeshStandardMaterial({ map, roughness, envMapIntensity: 0.65 });

/* ---------------- geometry, collected per material ---------------- */
const corners = (a, b, c, d) => [[a, c], [b, c], [b, d], [a, d]];
class Bag {
  constructor() { this.a = { position: [], normal: [], uv: [], uv1: [], color: [] }; this.i = []; this.set(); }
  /* look of the next parts: colour, brightness, light map panel, grain axis, or a fixed piece of the texture */
  set({ col = '#ffffff', k = 1, pan, grain, uv } = {}) {
    this.k = new THREE.Color(col).multiplyScalar(k).toArray(); return Object.assign(this, { pan: PAN[pan], grain, uv });
  }
  v(p, n, uv, s = 1) {
    const a = this.a, P = this.pan, R = this.uv;
    a.position.push(...p); a.normal.push(...n); a.color.push(...this.k.map(v => v * s));
    a.uv.push(...(R ? [lerp(R[0], R[2], uv[0]), lerp(R[1], R[3], uv[1])] : uv));
    a.uv1.push(...[0, 1].map(j => P ? (P.at[j] + 0.5 + clamp(p[P.uv[j]] / P.s[j]) * (P.n[j] - 1)) / LM : 0.98));   // no panel: an unlit texel
  }
  /* rectangle across axis ax at `at`, looking towards sg; u and v are the other two axes, s = brightness */
  face(ax, sg, at, u0, u1, v0, v1, s) {
    const U = ax ? 0 : 2, V = ax === 1 ? 2 : 1, turn = (ax === 2) !== (sg > 0), o = this.a.position.length / 3, n = [0, 0, 0], st = corners(0, 1, 0, 1); n[ax] = sg;
    corners(...(turn ? [u1, u0] : [u0, u1]), v0, v1).forEach(([u, v], j) => {
      const p = []; p[ax] = at; p[U] = u; p[V] = v;
      this.v(p, n, this.uv ? st[j] : V === this.grain ? [v, u] : [u, v], s);
    });
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); return this;
  }
  /* x0, x1, y0, y1, z0, z1, brightness of the faces along z */
  box(...b) {
    [[0, 4, 2], [1, 0, 4], [2, 0, 2]].forEach(([ax, u, v]) => [0, 1].forEach(j => this.face(ax, j * 2 - 1, b[ax * 2 + j], b[u], b[u + 1], b[v], b[v + 1], ax > 1 ? b[6] : 1)));
    return this;
  }
  /* any indexed geometry, turned by rx, ry, then moved */
  add(g, x, y, z, ry = 0, rx = 0) {
    const { position: P, normal: N, uv } = g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y, z)).attributes, o = this.a.position.length / 3;
    for (let i = 0; i < P.count; i++) this.v([P.getX(i), P.getY(i), P.getZ(i)], [N.getX(i), N.getY(i), N.getZ(i)], [uv.getX(i), uv.getY(i)]);
    for (const i of g.index.array) this.i.push(o + i);
    return this;
  }
  geo() {
    const g = new THREE.BufferGeometry(); g.userData.keep = true;     // outlives the scene
    for (const k in this.a) g.setAttribute(k, new THREE.Float32BufferAttribute(this.a[k], k.startsWith('uv') ? 2 : 3));
    g.setIndex(this.i); return g;
  }
}

/* ---------------- shell: floor, walls, window reveal, ceiling ---------------- */
const LIGHT = 4.3, DARK = 1.35;                              // factors on the shared plaster
function shell({ floor, plaster: w }) {
  const { x0, x1, y0, y1, d } = WIN, Z = 3.15, wall = (pan, k) => w.set({ pan, k, col: '#fff9f0' });
  floor.set({ pan: 'floor' }).face(1, 1, 0, 0, W, 0, D);
  [[LIGHT, 0, Z], [DARK, Z, D]].forEach(([k, a, b]) => { wall('left', k).face(0, 1, 0, a, b, 0, H); wall('right', k).face(0, -1, W, a, b, 0, H); });
  wall('back', LIGHT); [[0, x0, 0, H], [x1, W, 0, H], [x0, x1, 0, y0], [x0, x1, y1, H]].forEach(a => w.face(2, 1, 0, ...a));
  wall('', 3.2).face(0, 1, x0, -d, 0, y0, y1).face(0, -1, x1, -d, 0, y0, y1).face(1, -1, y1, x0, x1, -d, 0);
  wall('top', 5).face(1, -1, H, 0, W, 0, Z); wall('', 0.8).face(1, -1, H, 0, W, Z, D).face(2, -1, D, 0, W, 0, H);
  w.set({ col: '#0c0b0a' }).face(0, 1, 0.012, SLAT.z0, SLAT.z1, 0, H);   // felt behind the slats
}
function fittings({ black: b, lamp, led }) {
  const { x0, x1, y0, y1 } = WIN, f = 0.052, m = (x1 - x0 - f) / 3, k = 0.011, p = PEND, q = DECK;
  for (let i = 0; i < 4; i++) b.box(x0 + i * m, x0 + i * m + f, y0, y1, -0.2, -0.13);
  [y0, y1 - f].forEach(y => b.box(x0, x1, y, y + f, -0.2, -0.13)); b.box(x0 - 0.03, x1 + 0.03, y0 - 0.026, y0, -0.2, 0.045);
  b.box(0, W, 0, 0.065, 0, k); [[0, SLAT.z0, 0], [3.24, D, 0], [0, 3.07, W - k], [3.24, D, W - k]].forEach(([z0, z1, x]) => b.box(x, x + k, 0, 0.065, z0, z1));   // skirting, open where the partition stands
  [TAB.x0 + 0.5, TAB.x1 - 0.5].forEach(x => { const a = TAB.z0 + 0.1, c = TAB.z1 - 0.1; [[0, 0.7, a, a + 0.016], [0, 0.7, c - 0.016, c], [0, 0.012, a, c]].forEach(l => b.box(x - 0.04, x + 0.04, ...l)); });
  b.box(p.x0, p.x1, p.y, p.y + 0.055, p.z - 0.022, p.z + 0.022); [p.x0 + 0.35, p.x1 - 0.35].forEach(x => b.box(x - 0.0016, x + 0.0016, p.y, H, p.z - 0.0016, p.z + 0.0016));
  b.box(0.066, q.x, q.y0, q.y1, q.z0, q.z1).box(0.14, 0.23, q.y1, q.y1 + 0.062, 1.2, 2.1).box(0.066, TV.x, TV.y0, TV.y1, TV.z0, TV.z1);   // console, sound bar, screen
  b.box(W - 0.022, W, PIN.y0, PIN.y1, PIN.z0, PIN.z1);
  SHELF.y.forEach(y => { b.box(SHELF.x0, SHELF.x1, y - 0.026, y, 0, SHELF.d); led.box(SHELF.x0 + 0.02, SHELF.x1 - 0.02, y - 0.033, y - 0.026, 0.012, 0.024); });
  led.box(0.07, 0.08, q.y0 - 0.002, q.y0 + 0.005, q.z0 + 0.02, q.z1 - 0.02).box(0.07, 0.082, H - 0.03, H - 0.02, SLAT.z0 + 0.02, SLAT.z1 - 0.02);
  lamp.box(p.x0 + 0.012, p.x1 - 0.012, p.y - 0.004, p.y, p.z - 0.015, p.z + 0.015);
  const down = (x, z, n) => {                                 // recessed lamps
    b.box(x - n * 0.023 - 0.006, x + n * 0.023 + 0.006, H - 0.006, H, z - 0.03, z + 0.03);
    for (let i = 0; i < n; i++) { const c = x + (i - (n - 1) / 2) * 0.046; lamp.box(c - 0.017, c + 0.017, H - 0.007, H, z - 0.017, z + 0.017); }
  };
  down(0.42, 0.42, 1); [3.86, 4.95, 6.9].forEach(z => down(0.36, z, 1)); [0.95, 2.2, 4.3, 5.9, 7.5].forEach(z => down(6.64, z, 1)); [1.5, 3.5, 5.4].forEach(x => [2.62, 4.5, 7].forEach(z => down(x, z, 4)));
}
/* slats and table top */
function wood({ wood: b }) {
  const r = rng(3), n = 22, p = (SLAT.z1 - SLAT.z0) / n, { x0, x1, z0, z1, y } = TAB, e = 0.05;
  for (let i = 0; i < n; i++) {
    const z = SLAT.z0 + i * p; b.set({ k: 0.82 + r() * 0.36, pan: 'left', grain: 1 }).box(0.03, 0.066, 0, H - 0.02, z + 0.016, z + p - 0.02, 0.5);
  }
  b.set({ k: 1.15 }).box(x0, x1, y - 0.022, y, z0, z1, 1.2); b.set({ k: 0.6 }).box(x0 + e, x1 - e, y - 0.042, y - 0.022, z0 + e, z1 - e);
}

/* ---------------- city ----------------
   storeys shrink with the distance, which makes the view read deeper than it is */
const AIR = /* glsl */`
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
  float toGlow(vec2 d) { float g = dot(normalize(d + 1e-6), vec2(-.30, -.954)) * .5 + .5; return g * g * g; }   // where the sun went down
  vec3 sky(vec3 d) {
    float e = max(d.y, 0.), g = toGlow(d.xz);
    return vec3(.016, .030, .078) + vec3(.050, .130, .330) * exp(-e * 5.) + mix(vec3(.04, .06, .10), vec3(.66, .33, .12), g) * exp(-e * 26.) + vec3(.20, .06, .05) * g * exp(-e * 11.);
  }`;
const shader = (vary, vert, frag, o) => new THREE.ShaderMaterial({ vertexShader: vary + vert, fragmentShader: `${AIR}${vary}${frag}\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`, ...o });
const skyMat = () => shader('varying vec3 vD;', 'void main() { vec4 w = modelMatrix * vec4(position, 1.); vD = w.xyz - cameraPosition; gl_Position = (projectionMatrix * viewMatrix * w).xyww; }', /* glsl */`
  void main() {
    vec3 d = normalize(vD), c = sky(d);
    float e = d.y, a = atan(d.x, -d.z), g = toGlow(d.xz);
    vec2 p = d.xz / (max(e, 0.) + .10);                      // streaks of cloud on a high plane, lit from below
    float n = noise(p * vec2(.5, 1.7)) * .65 + noise(p * vec2(1.6, 5.) + 7.) * .35;
    c = mix(c, mix(vec3(.10, .12, .22), vec3(.62, .24, .20), g * exp(-e * 5.)), smoothstep(.52, .82, n) * smoothstep(.01, .06, e) * .55);
    float r = .016 + .010 * sin(a * 7. + 1.) + .006 * sin(a * 17.) + .030 * exp(-pow((a + .19) / .13, 2.));   // hills
    vec2 q = vec2(a * 260., e * 420.); float h = hash(floor(q));
    vec3 hill = mix(vec3(.045, .062, .115), sky(vec3(d.x, .02, d.z)) * .55, .55) + vec3(1., .62, .30) * step(.93, h) * smoothstep(.5, .2, length(fract(q) - .5)) * (h * 9. - 8.1);
    float t = clamp((e - .044) / .046, 0., 1.), w = mix(.0040, .0008, t) * (1. + .9 * step(abs(t - .4), .05));   // tower
    c = mix(c, hill, max(smoothstep(r + .0012, r - .0012, e), smoothstep(w + .0004, w - .0004, abs(a + .19)) * step(e, .090) * step(0., e)));
    gl_FragColor = vec4(c, 1.);`, { side: THREE.BackSide, depthWrite: false });   // xyww: always behind everything
const cityMat = () => shader('varying vec3 vL, vN, vM, vW; varying vec4 vS; varying vec3 vF;', /* glsl */`
  attribute vec4 aP, aS; attribute vec3 aW;                  // [x, y, z, turn] [w, h, d, seed] [storey, window pitch, lit share]
  void main() {
    vL = position * aS.xyz; vN = normal; vS = aS; vF = aW; float c = cos(aP.w), s = sin(aP.w); mat3 m = mat3(c, 0, -s, 0, 1, 0, s, 0, c);
    vW = m * vL + aP.xyz; vM = m * normal; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
  }`, /* glsl */`
  float band(float x, float a, float w) { return clamp((x - a) / w + .5, 0., 1.) * clamp((1. - a - x) / w + .5, 0., 1.); }
  void main() {
    vec3 v = vW - cameraPosition, c = mix(vec3(.034, .050, .105), vec3(.088, .070, .088), fract(vS.w * 7.)); float far = length(v);
    if (vM.y > .5) { vec2 q = vS.xz * .5 - abs(vL.xz); c *= mix(1.8, 1.1, smoothstep(.12, .3, min(q.x, q.y))); }   // roofs with a bright parapet
    else {
      bool side = abs(vN.x) > .5; float w = side ? vS.z : vS.x, u = side ? vL.z : vL.x;
      vec2 q = vec2(u / w + .5, vL.y / vS.y) * max(vec2(1.), floor(vec2(w / vF.y, vS.y / vF.x))), f = fract(q), px = max(fwidth(q), 1e-4);
      float blur = smoothstep(.5, 1.2, max(px.x, px.y)), win = mix(band(f.x, .15, px.x) * band(f.y, .24, px.y), .36, blur);
      vec2 id = floor(q) + vS.w * 71. + (side ? 17. : 0.);
      float t = hash(id + 5.7), b = hash(id + 9.1), on = mix(step(hash(id), vF.z), vF.z, blur);
      vec3 lamp = t > .88 ? vec3(.62, .82, 1.) : mix(vec3(1., .54, .22), vec3(1., .78, .48), t);
      c *= .5 + .5 * toGlow(vM.xz);
      c = mix(c, mix(vec3(.028, .046, .098), lamp * (.30 + 1.1 * b * b) * (.55 + .6 * f.y), on), win) + vec3(1., .50, .20) * .20 * exp(-(vW.y + 24.) / 3.5);
    }
    vec3 air = mix(vec3(.20, .13, .13), sky(vec3(v.x, far * .03, v.z)) * .62, smoothstep(-26., -4., vW.y));
    gl_FragColor = vec4(mix(c, air, 1. - exp(-pow(far / 150., 1.7))), 1.);`);
function cityGeo() {
  const r = rng(5), G = -24, rows = [], some = (a, b) => a + r() * b;
  const ring = (n, R, dR, w, dw, top, dt, d, fh, lit, tall) => {
    for (let i = 0; i < n; i++) {
      const t = r() < tall, a = lerp(-1.3, 1.3, (i + r()) / n), q = some(R, dR), wide = some(w, t ? 1.5 : dw), y = t ? some(0, R * 0.11 - 2) : some(top, dt), deep = some(d, 3), turn = r() * 0.8 - 0.4 - a, X = Math.sin(a) * q, Z = -Math.cos(a) * q;
      rows.push([X, G, Z, turn, wide, y - G, deep, r(), fh, fh * some(0.7, 0.5), lit]);
      if (r() < 0.6) rows.push([X, y, Z, turn, wide * some(0.2, 0.3), some(0.6, fh), deep * 0.4, r(), 9, 9, 0]);   // plant room
    }
  };
  ring(15, 30, 16, 8, 5, -9, 5.5, 8, 2.9, 0.3, 0); ring(74, 52, 34, 4.5, 4.5, -9, 8, 4.5, 1.65, 0.34, 0.05); ring(210, 92, 58, 3, 4, -7, 7.5, 3, 1.1, 0.4, 0.15);
  rows.push([0, G - 1, -90, 0, 420, 1, 178, 0.3, 9, 9, 0]);
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)); g.instanceCount = rows.length;
  ['aP', 'aS', 'aW'].forEach((k, j) => g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(rows.flatMap(q => q.slice(j * 4, j * 4 + 4))), j > 1 ? 3 : 4)));
  return g;
}

/* ---------------- things on the table and the shelves ---------------- */
function things({ things: b, alu, black, screen }) {
  const y = TAB.y, r = rng(5), flat = col => b.set({ col, uv: WHITE });
  const sheet = (uv, x, z, w, h, ry, up = 0.002) => b.set({ col: '#e8e4dc', uv }).add(new THREE.PlaneGeometry(w, h), x, y + up, z, ry, -P2);
  sheet(PLAN, 1.72, 1.5, 0.42, 0.59, 1.69); sheet(PAGE, 2.62, 1.62, 0.21, 0.297, -0.2); sheet(PAGE, 2.78, 1.6, 0.21, 0.297, 0.1, 0.004); sheet(PAGE, 3.6, 1.28, 0.21, 0.297, 3);
  [[2.32, 1.72], [3.42, 1.3], [1.3, 1.2]].forEach(([x, z]) => flat('#d9d5cd').add(lathe([[0, 0], [0.026, 0], [0.041, 0.07], [0.038, 0.07], [0.034, 0.05], [0, 0.05]], 16), x, y, z));
  flat('#1b1c1f').box(3.0, 3.16, y, y + 0.014, 1.66, 1.88).box(2.63, 2.77, y + 0.004, y + 0.01, 1.757, 1.763); flat('#7a4a2c').box(1.16, 1.32, y, y + 0.012, 1.62, 1.84);   // notebooks, a pen
  const tone = () => flat(['#c9c2b4', '#5b4636', '#2c3136', '#8a7a66', '#a8642f', '#3d4a50', '#6e2f22'][r() * 7 | 0]);
  const stack = (x0, x1, y0, z0, z1, n) => { while (n--) { const h = 0.02 + r() * 0.02; tone().box(x0, x1 - r() * 0.04, y0, y0 + h, z0 + r() * 0.03, z1); y0 += h; } };
  const row = (x, y0, n) => { while (n--) { const w = 0.018 + r() * 0.026; tone().box(x, x + w - 0.001, y0, y0 + 0.2 + r() * 0.1, 0.03, 0.24 - r() * 0.03); x += w; } };
  const [s0, s1, s2, s3] = SHELF.y; stack(0.1, 0.31, DECK.y1, 1.02, 1.17, 3); stack(5.68, 5.92, s1, 0.04, 0.22, 4); stack(6.4, 6.64, s3, 0.04, 0.22, 3);
  row(5.62, s0, 9); row(6.18, s1, 7); row(5.62, s2, 6); row(6.5, s2, 8);
  const vase = () => lathe([[0, 0], [0.034, 0], [0.056, 0.03], [0.062, 0.075], [0.046, 0.13], [0.02, 0.17], [0.018, 0.21], [0.024, 0.222], [0.014, 0.2], [0, 0.19]], 20);
  flat('#d4cdc0').add(vase(), 6.16, s2, 0.14); flat('#1a1919').add(vase(), 5.8, s3, 0.14);
  [[PLAN, 0.75, 1.25, 1.35, 2], [PAGE, 1.4, 1.61, 1.5, 1.8], [PLAN, 1.4, 1.75, 1.02, 1.45], [PAGE, 2, 2.35, 1.35, 1.85]].forEach(([uv, z0, z1, y0, y1]) => {
    b.set({ col: '#e8e3da', pan: 'right', uv }).face(0, -1, W - 0.0235, z0, z1, y0, y1);
  });
  // laptops: x, z, turn, on. The two that are off show their backs: no keys, no picture
  [[3.3, 1.22, Math.PI - 0.15], [1.42, 1.2, Math.PI + 0.12], [2.28, 1.66, 0.1, 1]].forEach(([x, z, ry, on]) => {
    const put = (bag, g, dy, dz, rx) => bag.add(g, x + dz * Math.sin(ry), y + dy, z + dz * Math.cos(ry), ry, rx);
    put(alu, new THREE.BoxGeometry(0.312, 0.013, 0.218), 0.0085, 0); put(alu, new THREE.BoxGeometry(0.312, 0.216, 0.005).translate(0, 0.108, 0), 0.013, -0.107, -0.3);
    if (on) { put(black, new THREE.PlaneGeometry(0.27, 0.1), 0.0155, -0.03, -P2); put(screen.set({ uv: [0, 0.102, 0.5, 0.414] }), new THREE.PlaneGeometry(0.3, 0.2).translate(0, 0.108, 0.003), 0.013, -0.107, -0.3); }
  });
  screen.set({ uv: [0, 0.4375, 1, 1] }).face(0, 1, TV.x + 0.0015, TV.z0 + 0.012, TV.z1 - 0.012, TV.y0 + 0.012, TV.y1 - 0.012);
}

const parts = kit => kit.own('office:parts', () => {
  const B = {}; ['floor', 'plaster', 'black', 'wood', 'lamp', 'led', 'things', 'alu', 'screen'].forEach(k => { B[k] = new Bag(); });
  [shell, fittings, wood, things].forEach(f => f(B)); Object.keys(B).forEach(k => { B[k] = B[k].geo(); });
  return B;
});
const view = kit => kit.own('office:view', () => [[new THREE.SphereGeometry(160, 24, 16), skyMat()], [cityGeo(), cityMat()]].map(q => { q[0].userData.keep = true; return q; }));
/* copies of a prop, at = [x, y, z, turn, size], in one geometry per material: the draw calls of a single one */
const crowd = (kit, [key, proto, at]) => kit.own('office:' + key, () => {
  const g = proto(kit), out = []; g.updateMatrixWorld(true);
  g.traverse(o => {
    if (!o.isMesh) return;
    const geo = merge(at.map(([x, y, z, ry, k = 1]) => o.geometry.clone().applyMatrix4(new THREE.Matrix4().makeRotationY(ry).scale(new THREE.Vector3(k, k, k)).setPosition(x, y, z).multiply(o.matrixWorld))));
    geo.userData.keep = true; out.push([geo, o]);
  });
  return out;
});
const PROPS = [
  ['chairs', chair, [[1.45, 0, 0.86, 0.12], [2.38, 0, 0.81, -0.18], [3.3, 0, 0.86, 0.08], [4.24, 0, 0.84, -0.1], [1.38, 0, 2.14, Math.PI + 0.2], [2.5, 0, 2.42, Math.PI - 0.5], [3.36, 0, 2.12, Math.PI + 0.08], [4.28, 0, 2.15, Math.PI - 0.12]]],
  ['shrubs', kit => shrub(kit, { r: 0.17, seed: 2, pot: 'black', shadow: false }), [[0.21, DECK.y1, 2.6, 0], [5.98, SHELF.y[3], 0.14, 1], [6.56, SHELF.y[1], 0.14, 2.4]]],
  ['plants', kit => dracaena(kit, { h: 1.78, seed: 6, pot: 'white' }), [[0.5, 0, 0.5, 0], [0.36, 0, 4.7, 2, 0.56]]],   // lobby: low enough to stay out of the view
];
export function* officePrep(kit) {
  for (const f of [k => k.mats.stoneFloor, k => k.mats.plaster, lightTex, woodTex, printTex, screenTex, parts, view]) { f(kit); yield; }
  for (const p of PROPS) { p[1](kit); yield; crowd(kit, p); yield; }
}

export function officeRoom(kit) {
  const L = kit.lights, M = kit.mats, B = parts(kit), glass = kit.own('office:screens', () => new THREE.MeshBasicMaterial({ map: screenTex(kit), color: '#cfcfcf' }));
  kit.add(B.floor, baked(kit, 'floor', () => M.stoneFloor.clone()), false); kit.add(B.plaster, baked(kit, 'plaster', matt(M.plaster.map, 0.9)), false);
  kit.add(B.black, M.black); kit.add(B.wood, baked(kit, 'wood', matt(woodTex(kit), 0.42))); kit.add(B.things, baked(kit, 'things', matt(printTex(kit), 0.5))); kit.add(B.alu, M.alu);
  [[B.lamp, M.lamp], [B.led, M.led], [B.screen, glass]].forEach(([g, m]) => kit.add(g, m, false, false));
  view(kit).forEach(([g, m], i) => { const o = kit.add(g, m, false, false); o.renderOrder = i - 1; o.frustumCulled = false; });
  PROPS.forEach(p => crowd(kit, p).forEach(([g, o]) => { kit.add(g, o.material, o.castShadow, o.receiveShadow).renderOrder = o.renderOrder; }));

  // light
  kit.scene.background = new THREE.Color('#0b0b0d'); kit.scene.environmentIntensity = 0.3;
  const set = (l, col, i, p, distance = 0, to, angle) => { l.color.set(col); l.intensity = i; l.position.set(...p); l.distance = distance; l.decay = 2; if (to) { l.target.position.set(...to); l.angle = angle; l.penumbra = 1; } };
  L.hemi.color.set('#cdd6e6'); L.hemi.groundColor.set('#4a3d30'); L.hemi.intensity = 0.32;
  set(L.key, '#ffdcb2', 15, [2.85, PEND.y - 0.03, PEND.z], 0, [2.85, 0, PEND.z], 1.25);
  set(L.fill, '#ffe3c4', 16, [3.3, H - 0.05, 6.2], 0, [3.1, 0.7, 3.2], 0.9);
  set(L.pend, '#ffd8ac', 2.2, [2.6, 2.3, 1.7], 5);
  set(L.sconces[0], '#ff9e54', 0.5, [0.24, 0.3, 1.9], 2);     // under the console
  set(L.sconces[1], '#ffa860', 0.8, [6.2, 1.5, 0.5], 2.2);    // shelves
  set(L.niche, '#5f93ff', 2, [3.1, 1.75, 0.12], 6.5);         // evening sky: gleam on floor and chairs
}
