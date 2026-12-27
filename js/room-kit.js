/* GLASS STUDIO — what the bathroom and the vanity corner are built from. Metres, y up.
   Washers, LED coves and window light are calculated once into a small half-float light map: it never bands and looks
   the same on phones and behind the glass. Vertex colours darken the corners, everything of one material is one mesh. */
import * as THREE from 'three';
import { rng, shadowMat, merge } from './materials3d.js';
import { P2, TAU, lerp, clamp, ss, lit as prop, tex as picture, rod as cylinder, tube as pipe, lathe as spin } from './props-base.js';

export { P2, TAU, lerp, clamp, ss };
export const RW = 3.3, RH = 2.65;
export const lin = (c, k = 1) => { const q = new THREE.Color(c); return [q.r * k, q.g * k, q.b * k]; };

/* ---------------- baked light ---------------- */
/* (u, v) on a plane across an axis -> point, like the tiles' uv */
const at3 = (ax, at, u, v) => ax === 'z' ? [u, v, at] : ax === 'x' ? [at, v, u] : [u, at, v];
export const LAMP = lin('#ffe6cb'), LED = lin('#ffd09c');
/* recessed downlight: soft cone, inverse square law */
export const lamp = (x, z, k, a = 0.98, c0 = Math.cos(a), c1 = Math.cos(a * 0.3)) => ({ c: LAMP, f(p, n) {
  const dx = x - p[0], dy = RH - p[1], dz = z - p[2], r = Math.sqrt(dx * dx + dy * dy + dz * dz), g = dx * n[0] + dy * n[1] + dz * n[2];
  return g <= 0 || dy < c0 * r ? 0 : k * ss(c0, c1, dy / r) * g / (r * r * r);
} });
/* LED strip along x, shining towards (ey, ez) */
export const strip = (x0, x1, y, z, k, ey = -1, ez = 0, c = LED) => ({ c, f(p, n) {
  const dy = y - p[1], dz = z - p[2], r = Math.hypot(dy, dz) + 0.006, g = (dy * n[1] + dz * n[2]) / r, e = -(dy * ey + dz * ez) / r;
  if (g <= 0 || e <= 0) return 0;
  const a = x0 - p[0], b = x1 - p[0];
  return k * g * e / r * (b / Math.hypot(b, r) - a / Math.hypot(a, r)) / 2;
} });
export const even = (k, c = LAMP) => ({ c, f: typeof k === 'function' ? k : () => k });
/* areas: { name, ax, s: direction the face looks, at, box: [u0, u1, v0, v1], w, h: texels, e: emitters }.
   later: do not calculate yet, `todo` then holds one small step per area */
export function bake(areas, later = false) {
  const W = 256, area = {}, half = THREE.DataUtils.toHalfFloat; let x = 0, y = 0, row = 0;
  areas.forEach(a => { if (x + a.w > W) { x = 0; y += row; row = 0; } a.x = x; a.y = y; x += a.w; row = Math.max(row, a.h); area[a.name] = a; });
  const H = y + row, px = new Uint16Array(W * H * 4), tex = new THREE.DataTexture(px, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.channel = 1; tex.needsUpdate = true;
  const todo = areas.map(a => () => {
    const n = at3(a.ax, a.s, 0, 0), [u0, u1, v0, v1] = a.box;
    for (let j = 0; j < a.h; j++) for (let i = 0; i < a.w; i++) {
      const p = at3(a.ax, a.at, lerp(u0, u1, i / (a.w - 1)), lerp(v0, v1, j / (a.h - 1))), o = ((a.y + j) * W + a.x + i) * 4; let r = 0, g = 0, b = 0;
      for (const e of a.e) { const k = e.f(p, n); r += k * e.c[0]; g += k * e.c[1]; b += k * e.c[2]; }
      px[o] = half(r); px[o + 1] = half(g); px[o + 2] = half(b);
    }
  });
  if (!later) todo.splice(0).forEach(f => f());
  return { tex, area, W, H, todo };
}
const lightUV = (lm, A, u, v) => [(A.x + 0.5 + clamp(u) * (A.w - 1)) / lm.W, (A.y + 0.5 + clamp(v) * (A.h - 1)) / lm.H];

/* ---------------- geometry ---------------- */
const shape = (ix, attributes) => {
  const g = new THREE.BufferGeometry(); g.setIndex(ix);
  for (const k in attributes) g.setAttribute(k, new THREE.Float32BufferAttribute(attributes[k], k.startsWith('uv') ? 2 : 3));
  return g;
};
const smooth = (ix, position, uv) => { const g = shape(ix, { position, uv }); g.computeVertexNormals(); return g; };
/* rows of m points each, joined to a closed skin */
const skin = (rows, m, flip) => {
  const ix = []; for (let j = 0; j < rows - 1; j++) for (let i = 0; i < m; i++) { const a = j * m + i, b = j * m + (i + 1) % m, c = b + m, d = a + m; if (flip) ix.push(a, b, d, b, c, d); else ix.push(a, d, b, b, d, c); }
  return ix;
};
/* how much light a corner keeps at distance d */
export const crease = (d, r = 0.34, lo = 0.5) => 1 - (1 - lo) * Math.max(0, 1 - d / r) ** 2;
export const cuts = (a, b, ...more) => [...new Set([a, a + 0.05, a + 0.13, a + 0.3, b - 0.3, b - 0.13, b - 0.05, b, ...more])].filter(v => v >= a && v <= b).sort((p, q) => p - q);
/* flat faces on axis planes: uv in metres, uv1 into the light map, shaded per vertex by ao(u, v) */
export class Faces {
  constructor(lm) { this.lm = lm; this.i = []; this.a = { position: [], normal: [], uv: [], uv1: [], color: [] }; }
  add(ax, s, at, U, V, { ao, area = 'none', map, skip = [] } = {}) {
    const { a: { position, normal, uv, uv1, color }, lm } = this, o = position.length / 3, m = U.length, flip = (ax === 'z') !== (s > 0), A = lm.area[area], [a0, a1, b0, b1] = map || A.box;
    for (const v of V) for (const u of U) {
      const k = ao ? ao(u, v) : 1; position.push(...at3(ax, at, u, v)); normal.push(...at3(ax, s, 0, 0)); uv.push(u, v); color.push(k, k, k);
      uv1.push(...lightUV(lm, A, (u - a0) / (a1 - a0), (v - b0) / (b1 - b0)));
    }
    for (let j = 0; j < V.length - 1; j++) for (let i = 0; i < m - 1; i++) {
      const u = (U[i] + U[i + 1]) / 2, v = (V[j] + V[j + 1]) / 2, a = o + j * m + i, b = a + 1, c = b + m, d = a + m;
      if (skip.some(q => u > q[0] && u < q[1] && v > q[2] && v < q[3])) continue;
      if (flip) this.i.push(a, c, b, a, d, c); else this.i.push(a, b, c, a, c, d);
    }
    return this;
  }
  geo() { return shape(this.i, this.a); }
}
/* vertex colours: rgb (may exceed 1 for lamps), times shade(x, y, z, normalY) */
export function tint(g, c = [1, 1, 1], shade) {
  const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 3), k = typeof c === 'string' ? lin(c) : c;
  for (let i = 0; i < p.count; i++) { const s = shade ? shade(p.getX(i), p.getY(i), p.getZ(i), n.getY(i)) : 1; for (let j = 0; j < 3; j++) a[i * 3 + j] = k[j] * (s.length ? s[j] : s); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
export const move = (g, at, rot) => { if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot))); if (at) g.translate(...at); return g; };
export const weld = list => merge(list);
/* box with narrow chamfers, looks rounded for 44 triangles: the faces of a plain box are pulled in by r, the list (a = corner 0 ...) joins their corners */
const BEV = [...'acbcdbegfghfikjkljmonopnqsrstruwvwxvalrbujctndpweivfqkgxohmsajlabjcnpcpdartatcbwubdwekiefkgomgmhfsqfhsevxexgkqrkrliuvijumtsmntoxwowp'].map(c => c.charCodeAt(0) - 97);
function bev(w, h, d, r = 0.003, at, rot) {
  const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position.array, n = g.attributes.normal.array;
  for (let i = 0; i < 72; i++) if (!n[i]) p[i] -= Math.sign(p[i]) * r;
  g.setIndex(BEV); return move(g, at, rot);
}
/* box between two corners */
export const slab = (x0, x1, y0, y1, z0, z1, r) => bev(x1 - x0, y1 - y0, z1 - z0, r, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]);
/* wood: grain runs along axis ax (0 x, 1 y, 2 z) */
export function grain(g, ax, off = 0) {
  const p = g.attributes.position.array, uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p[i * 3 + ax] + off * 3.7, p[i * 3 + (ax + 1) % 3] + p[i * 3 + (ax + 2) % 3] + off);
  return g;
}
export const rod = (a, b, r, n = 14, r2) => cylinder(a, b, r, n, r2);
export const tube = (pts, r, seg = 40, n = 10) => pipe(pts, r, seg, n);
export const lathe = (pts, seg = 28, at, rot) => move(spin(pts, seg), at, rot);
/* rounded rectangle at height y, m + 1 points per corner */
export function ring(cx, cz, hx, hz, r, y, m = 6) {
  return Array.from({ length: 4 * m + 4 }, (_, i) => {
    const c = i / (m + 1) | 0, w = (c + i % (m + 1) / m) * P2;
    return [cx + (c % 3 ? -1 : 1) * (hx - r) + Math.cos(w) * r, y, cz + (c < 2 ? 1 : -1) * (hz - r) + Math.sin(w) * r];
  });
}
/* skin over rings, from the outside bottom over the rim down into the bowl */
export function loft(rings, shut = true) {
  const m = rings[0].length, p = rings.flat(2), ix = skin(rings.length, m);
  if (shut) {   // last ring closes in one point
    const l = rings[rings.length - 1], o = p.length / 3, k = o - m; p.push(...[0, 1, 2].map(i => l.reduce((s, q) => s + q[i], 0) / m));
    for (let i = 0; i < m; i++) ix.push(k + i, o, k + (i + 1) % m);
  }
  return smooth(ix, p, new Array(p.length / 3 * 2).fill(0));
}
/* cloth: outline of a strip t thick, folded round a gap 2r, arms a (top) and b (bottom) towards -x */
export function fold(a, b, r, t, step = 0.04) {
  const p = [], arm = (x0, x1, y) => { const n = Math.max(1, Math.round(Math.abs(x1 - x0) / step)); for (let i = 0; i <= n; i++) p.push([lerp(x0, x1, i / n), y]); };
  const arc = (q, n) => { for (let i = 1; i < n; i++) { const w = (i / n - 0.5) * Math.PI; p.push([Math.cos(w) * Math.abs(q), Math.sin(w) * q]); } };
  arm(-b, 0, -r - t); arc(r + t, 8); arm(0, -a, r + t); arm(-a, 0, r); arc(-r, 4); arm(0, -b, -r); return p;
}
/* sweeps an outline along z, ends softly rounded; f(p) shapes every point */
export function sweep(out, L, n, f, soft = 0.006) {
  const m = out.length, p = [], uv = [], z = [[-L / 2, soft], [-L / 2 + soft * 0.4, soft * 0.3]];
  for (let k = 0; k <= n; k++) z.push([lerp(-L / 2 + soft, L / 2 - soft, k / n), 0]); z.push([L / 2 - soft * 0.4, soft * 0.3], [L / 2, soft]);
  const nor = out.map((q, i) => { const a = out[(i + m - 1) % m], b = out[(i + 1) % m], x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
  z.forEach(([zz, inset]) => out.forEach((q, i) => { const v = [q[0] - nor[i][0] * inset, q[1] - nor[i][1] * inset, zz]; if (f) f(v); p.push(...v); uv.push(q[0] + q[1], zz); }));
  const ix = skin(z.length, m, true), last = (z.length - 1) * m;
  THREE.ShapeUtils.triangulateShape(out.map(q => new THREE.Vector2(...q)), []).forEach(([a, b, c]) => ix.push(a, c, b, last + a, last + b, last + c));
  return smooth(ix, p, uv);
}
/* soft shadow or glow card lying on a surface */
export const card = (ax, at, u, v, w, h, turn = 0) => {
  const g = new THREE.PlaneGeometry(w, h).rotateZ(turn);
  return ax === 'y' ? g.rotateX(-P2).translate(u, at, v) : ax === 'z' ? g.translate(u, v, at) : g.rotateY(at > 1 ? -P2 : P2).translate(at, v, u);
};

/* ---------------- textures ---------------- */
export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
export const tex = (kit, c, size, srgb = true) => { const t = picture(kit, c, size); if (!srgb) t.colorSpace = ''; return t; };
/* 10 cm mosaic for the shower floor, cut from the shared stone slab: one family */
export const mosaic = kit => kit.own('bath:mosaic', () => {
  const src = kit.mats.stoneWall.map.image, n = 12, px = kit.thumb || kit.low ? 512 : 768, d = px / n, r = rng(12), q = src.width / 24, j = px / 300;
  const lines = (g, w, d) => { for (let i = 0; i <= n; i++) { g.fillRect(i * d - w / 2, 0, w, px); g.fillRect(0, i * d - w / 2, px, w); } }, each = f => { for (let i = 0; i < n * n; i++) f(i % n, i / n | 0); };
  const off = () => (r() * 4 | 0) * q * 6 + (0.24 + r() * 4.52) * q;                    // inside one of its 4 x 4 tiles, clear of the joints
  const map = canvas(px, px, g => {
    each((x, y) => { g.drawImage(src, off(), off(), q, q, x * d, y * d, d, d); g.fillStyle = `rgba(150,143,134,${0.45 + r() * 0.12})`; g.fillRect(x * d, y * d, d, d); });   // calm: the slab only shines through
    g.fillStyle = '#4b4742'; lines(g, j, d);
  });
  const data = canvas(px / 2, px / 2, g => { each((x, y) => { g.fillStyle = `rgb(225,${92 + r() * 34 | 0},0)`; g.fillRect(x * d / 2, y * d / 2, d / 2, d / 2); }); g.fillStyle = 'rgb(0,240,0)'; lines(g, j / 2, d / 2); });
  return [tex(kit, map, 1.2), tex(kit, data, 1.2, false)];
});
/* terry cloth: dense small loops */
export const terry = kit => kit.own('bath:terry', () => tex(kit, canvas(128, 128, (g, w) => {
  const r = rng(77); g.fillStyle = '#8f8f8f'; g.fillRect(0, 0, w, w);
  for (let i = 0; i < 2600; i++) { const s = 1 + r() * 1.3, v = 105 + r() * 150 | 0; g.fillStyle = `rgba(${v},${v},${v},.75)`; g.fillRect(r() * w, r() * w, s, s * 1.2); }
}), 0.07));
/* the props' timber, turned so that the grain runs along u */
export const timber = kit => kit.own('bath:timber', () => { const t = prop(kit, 'timber').map.clone(); t.rotation = P2; return t; });
export const label = kit => kit.own('bath:label', () => tex(kit, canvas(128, 160, (g, w, h) => {
  g.fillStyle = '#e9e2d4'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a2622'; g.textAlign = 'center';
  g.font = '600 30px Georgia, serif'; g.fillText('GS', 64, 50); g.font = '600 11px Arial, sans-serif'; g.fillText('GLASS STUDIO', 64, 74); g.fillRect(34, 88, 60, 2); g.fillRect(46, 132, 36, 5);
})));

/* ---------------- materials ---------------- */
export const S = o => new THREE.MeshStandardMaterial(o);
export const MAT = {
  terry: kit => S({ map: terry(kit), bumpMap: terry(kit), bumpScale: 1.4, roughness: 1, vertexColors: true, envMapIntensity: 0.4 }),
  timber: kit => S({ map: timber(kit), color: '#eaba8e', roughness: 0.55, vertexColors: true, envMapIntensity: 0.6 }),
  amber: () => S({ roughness: 0.1, vertexColors: true, envMapIntensity: 1.5 }),
  label: kit => S({ map: label(kit), roughness: 0.7, envMapIntensity: 0.4 }),
  emit: () => new THREE.MeshBasicMaterial({ vertexColors: true }),
  enamel: kit => { const m = kit.mats.ceramic.clone(); m.vertexColors = true; return m; },
  pad: () => shadowMat('pad', 0.62), edge: () => shadowMat('edge', 0.62), spot: () => shadowMat('spot', 0.7),
};
export const mat = (kit, name) => kit.own('bath:' + name, () => MAT[name](kit));
/* large surfaces: shared stone plus corner shading and the light map of the room */
export const lit = (kit, name, id, lm) => kit.own(`bath:${name}:${id}`, () => {
  const m = kit.mats[{ wall: 'stoneWall', ceil: 'ceiling' }[name] || 'stoneFloor'].clone();
  if (name === 'floor') { m.roughness = 0.78; m.envMapIntensity = 1; }
  if (name === 'field') { const [a, b] = mosaic(kit); m.map = a; m.bumpMap = m.roughnessMap = b; }
  m.vertexColors = true; m.lightMap = lm.tex; return m;
});

/* ---------------- lights and parts ---------------- */
export const bulb = (l, color, k, pos, distance) => { l.color.set(color); l.intensity = k; l.position.set(...pos); l.distance = distance; l.decay = 2; };
export const aim = (l, color, k, pos, to, angle, distance = 9) => { bulb(l, color, k, pos, distance); l.target.position.set(...to); l.angle = angle; l.penumbra = 1; };

/* ceiling with real holes for the recessed lamps: black rim, bright cone, glowing disc */
export function ceiling(kit, lm, id, D, lamps, z0, B) {
  const s = new THREE.Shape([[0, z0], [RW, z0], [RW, D], [0, D]].map(p => new THREE.Vector2(...p)));
  lamps.forEach(([x, z]) => s.holes.push(new THREE.Path().absarc(x, z, 0.037, 0, TAU, true)));
  const g = new THREE.ShapeGeometry(s, 6).rotateX(P2).translate(0, RH, 0), p = g.attributes.position, uv = [];
  for (let i = 0; i < p.count; i++) uv.push(...lightUV(lm, lm.area.ceil, p.getX(i) / RW, p.getZ(i) / D));
  g.setAttribute('uv1', new THREE.Float32BufferAttribute(uv, 2)); tint(g);
  kit.add(g, lit(kit, 'ceil', id, lm), false, true);
  lamps.forEach(([x, z, k]) => {
    B.black.push(lathe([[0.034, 0.002], [0.036, -0.003], [0.047, -0.003], [0.05, 0]], 24, [x, RH, z]));
    B.emit.push(tint(lathe([[0, 0.045], [0.024, 0.045], [0.0245, 0.044], [0.036, -0.002]], 24, [x, RH, z]), '#fff1dc', (a, y) => (y > RH + 0.0435 ? 7 : 0.35 + 2.2 * ((y - RH) / 0.045) ** 2) * (0.55 + 0.45 * k)));
  });
}
/* LED profile in the ceiling along the back wall */
export function cove(B, x0, x1, z0) {
  B.black.push(slab(x0, x1, RH - 0.003, RH + 0.03, 0, z0 + 0.002, 0.001));
  B.emit.push(tint(slab(x0, x1, RH - 0.005, RH, 0.012, z0 - 0.012, 0.001), lin('#ffcf96', 9)));
}
/* amber bottle, dark up to the liquid line */
export function bottle(B, [x, y, z, r, h, pump = 1, turn = 0]) {
  const body = lathe([[0, 0], [r * 0.9, 0], [r, 0.004], [r, h * 0.7], [r * 0.95, h * 0.76], [r * 0.72, h * 0.84], [r * 0.4, h * 0.89], [r * 0.37, h], [0, h]], 26);
  B.amber.push(move(tint(body, [1, 1, 1], (a, q) => q < h * 0.52 ? lin('#120905') : lin('#3d1c09', lerp(0.7, 1.2, ss(h * 0.52, h * 0.85, q)))), [x, y, z]));
  B.black.push(lathe([[0, 0], [r * 0.46, 0], [r * 0.46, 0.02], [r * 0.4, 0.022], [0, 0.022]], 18, [x, y + h * 0.96, z]));
  if (pump) {
    const t = y + h * 0.96;
    B.black.push(rod([x, t, z], [x, t + 0.042, z], 0.0035, 8), rod([x, t + 0.04, z], [x, t + 0.052, z], 0.0095, 14), rod([x, t + 0.047, z], [x + Math.cos(turn) * 0.036, t + 0.043, z + Math.sin(turn) * 0.036], 0.0042, 8));
  }
  B.label.push(new THREE.CylinderGeometry(r + 0.0006, r + 0.0006, h * 0.4, 14, 1, true, -1.05, 2.1).rotateY(P2 - turn - 0.5).translate(x, y + h * 0.36, z));
}
/* folded towel, fold towards +z, origin at the bottom centre */
export function towel(B, c, w, d, t, at, turn, seed) {
  const r = rng(seed), a = r() * 6, b = r() * 6, g = sweep(fold(d - 0.02, d - 0.03 * r(), 0.0008, t), w, 7, p => {
    p[1] += Math.sin(p[2] * 17 + a) * Math.sin(p[0] * 13 + b) * 0.0022; p[0] += Math.sin(p[2] * 21 + b) * 0.0025; p[1] *= 1 - 0.1 * ss(d * 0.4, d, -p[0]);
  }, 0.008);
  B.terry.push(move(tint(g.translate(d / 2 - t, t + 0.001, 0), c, (x, y, z, n) => lerp(0.55, 1, ss(-0.9, 0.5, n)) * lerp(0.72, 1, ss(0, t, y))), at, [0, turn - P2, 0]));
}
/* towel over a rail, the arm `front` towards the room */
export function hanging(c, w, front, back, r, seed) {
  const q = rng(seed), a = q() * 6, b = q() * 6, g = sweep(fold(front, back, r, 0.008, 0.05), w, 14, p => {
    const k = ss(0.02, front, -p[0]), s = Math.sign(p[1]); p[1] += s * k * 0.006 + (Math.sin(p[2] * 26 + a) + 0.6 * Math.sin(p[2] * 47 + b)) * 0.009 * k; p[2] *= 1 - 0.05 * k;
  }, 0.005);
  return tint(g.rotateZ(P2).rotateY(Math.PI), c, (x, y, z, n) => (y < -front + 0.09 && y > -front + 0.06 && z > 0 ? 0.72 : 1) * lerp(1, 0.82, ss(-0.1, -front, y)));
}

/* one mesh per material; lamps and shadow cards neither cast nor receive, small parts do not cast */
export function finish(kit, B) {
  for (const k in B) if (B[k]?.length) kit.add(merge(B[k]), MAT[k] ? mat(kit, k) : kit.mats[k], !/rubber|steel|label|emit|pad/.test(k), !/emit|pad/.test(k)).renderOrder = +(k === 'pad');
}
