/* GLASS STUDIO — props for the 3D scenes: terrace lounge set. */
import * as THREE from 'three';
import { P2, lerp, clamp, ss, V3, rng, lit, own, put, tint, weld, smooth, soft, bar, rod, piping, lathe, softShadow } from './props-base.js';

const CLOTH = { base: '#9d9486', amber: '#80694b', green: '#36453b', charcoal: '#45423f' };
/* box cushion with a crowned top and piping along both edges */
function cushion(w, h, d, r, c, { crown = .02, seed = 1, shade = () => 1 } = {}) {
  const q = rng(seed), a = [q() * 6, q() * 6, q() * 6], hx = w / 2, hy = h / 2, hz = d / 2, X = hx - r, Z = hz - r, e = (r + .0018) * Math.SQRT1_2, up = hy - r + e;
  const bend = v => {
    const u = clamp(1 - (v.x / hx) ** 2), s = clamp(1 - (v.z / hz) ** 2), k = clamp(1 - (v.y / hy) ** 2) ** .7;
    const wob = Math.sin(v.x * 9 + a[0]) * Math.sin(v.z * 8 + a[1]) + .6 * Math.sin(v.x * 17 + v.z * 13 + a[2]), x = v.x / hx, z = v.z / hz;
    v.y += Math.sign(v.y) * (u * s) ** .55 * (crown + wob * .0035);
    v.x += Math.sign(x) * Math.abs(x) ** 8 * k * (.012 + wob * .002); v.z += Math.sign(z) * Math.abs(z) ** 8 * k * (.012 + wob * .002);
  };
  const parts = [[tint(soft(w, h, d, r, { nx: 4, nz: 4, c: 2, bend }), c, (x, y, z) => lerp(.6, 1, ss(-hy, hy * .3, y)) * shade(x, y, z))]];
  [1, -1].forEach(s => {
    const pts = [], add = (x, z) => { const v = V3(x, s * up, z); bend(v); pts.push(v.toArray()); };
    [[1, 1, 0], [-1, 1, P2], [-1, -1, Math.PI], [1, -1, P2 * 3]].forEach(([sx, sz, a0], i) => {
      for (let j = 0; j <= 3; j++) add(sx * X + Math.cos(a0 + j * P2 / 3) * e, sz * Z + Math.sin(a0 + j * P2 / 3) * e);
      for (let j = 1; j < 5; j++) { const t = 1 - j / 2.5; add(...[[t * X, Z + e], [-X - e, t * Z], [-t * X, -Z - e], [X + e, -t * Z]][i]); }
    });
    parts.push([tint(piping(pts, .0042, 4, [0, 1, 0]), c, (x, y, z) => (s > 0 ? .92 : .5) * shade(x, y, z))]);
  });
  return weld(parts);
}
/* throw pillow with a dent in the top edge; stands on its lower edge, faces +z */
function pillow(w, t) {
  const n = 11, parts = [], cx = .06, P = (u, v) => [u * w / 2 * (1 - .1 * (1 - v * v) * u * u), v * w / 2 * (1 - .07 * (1 - u * u) * v * v) - .03 * Math.exp(-(((u - cx) / .52) ** 2)) * ss(-.2, 1, v)];
  const sides = [1, -1].map(s => {
    const f = new THREE.PlaneGeometry(2, 2, n, n), p = f.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = Math.sin(p.getX(i) * P2), v = Math.sin(p.getY(i) * P2), [x, y] = P(u, v), du = 1 - Math.abs(u), dv = 1 - Math.abs(v), l = Math.hypot(du, dv);
      const crease = Math.sin(Math.atan2(dv, du) * 8 + (u > 0) + (v > 0) * 2) * Math.exp(-l * 1.5) * ss(.02, .35, l), dent = Math.exp(-(((u - cx) / .3) ** 2)) * ss(.15, 1, v);
      p.setXYZ(i, x, y, s * clamp((1 - u * u) * (1 - v * v)) ** .42 * t / 2 * (1 + .2 * crease - .34 * dent - .12 * v)); f.attributes.uv.setXY(i, x, y);
    }
    if (s < 0) f.index.array.reverse();
    return [f];
  });
  parts.push([tint(smooth(weld(sides)), '#ffffff', (x, y, z) => lerp(.55, 1, ss(-w / 2, -w * .05, y)) * lerp(.62, 1, ss(0, t * .3, Math.abs(z))))]);
  const pts = []; for (let i = 0; i < 4; i++) for (let j = 1; j < n - 1; j++) { const k = Math.sin((j / n * 2 - 1) * P2); pts.push([...P(...[[k, 1], [1, -k], [-k, -1], [-1, k]][i]), 0]); }
  parts.push([tint(piping(pts, .0042, 4, [0, 0, 1]), '#ffffff', () => .85)]);
  return weld(parts).translate(0, w / 2 * .92, 0);
}
/* sofa or armchair, faces +z */
function seat(kit, w, n, pillows, id) {
  const g = new THREE.Group(), D = .84, T = .028, x1 = w / 2 - T / 2;
  put(g, own(kit, id + ':frame', () => {
    const p = [], add = (W, H, L, x, y, z) => p.push([new THREE.BoxGeometry(W, H, L), '#fff', [x, y, z]]), z = D / 2 - T / 2, m = Math.round(w / .085);
    [-x1, x1].forEach(x => { add(T, .55, T, x, .275, z); add(T, .7, T, x, .35, -z); [T / 2, .25, .536].forEach(y => add(T, T, D - T * 2, x, y, 0)); });
    add(w - T * 2, .04, T, 0, .244, z); add(w - T * 2, .04, T, 0, .244, -z); add(w - T * 2, T, T, 0, .686, -z); add(w - T * 2, .014, D - T * 2, 0, .257, 0);
    for (let i = 1; i < m; i++) { const x = lerp(-x1, x1, i / m); p.push([rod([x, .26, -z], [x, .68, -z], .0045, 5)]); }
    return weld(p);
  }), kit.mats.black);
  put(g, own(kit, id + ':wood', () => weld([-1, 1].map(s => [bar(.062, .02, D - .03, .005), '#fff', [s * (w / 2 - .024), .562, 0]]))), lit(kit, 'timber'), false);
  put(g, own(kit, id + ':cloth', () => {
    const p = [], W = (w - T * 2 - .012) / n;
    const base = cushion(W - .006, .15, .7, .02, CLOTH.base, { crown: .02, seed: 3, shade: (x, y, z) => lerp(.5, 1, ss(-.32, -.12, z)) }), back = cushion(W - .012, .15, .44, .024, CLOTH.base, { crown: .026, seed: 13, shade: (x, y, z) => lerp(.6, 1, ss(.22, .08, z)) });
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * W;
      p.push([base.clone(), 0, [x, .341, .052]], [back.clone(), 0, [x, .64, -.285], [P2 - .2, 0, 0]]);
    }
    const plump = own(kit, 'pillow', () => pillow(.46, .2));
    pillows.forEach(([x, z, s, c, ry, rz]) => { const q = plump.clone().scale(s, s, s), a = q.attributes.color.array, t = new THREE.Color(CLOTH[c]).toArray(); a.forEach((v, i) => { a[i] = v * t[i % 3]; }); p.push([q, 0, [x, .435, z], [-.32, ry, rz]]); });
    return weld(p);
  }), lit(kit, 'linen'));
  g.add(softShadow(kit, w + .3, D + .3, { k: .6 }));
  return g;
}
export function sofa(kit, { w = 2.1 } = {}) {
  const e = w / 2 - .32;
  return seat(kit, w, Math.max(2, Math.round(w / .95)), [[-e, -.06, 1, 'amber', .32, .05], [-e + .3, -.02, .87, 'charcoal', .1, -.06], [e, -.05, 1, 'green', -.3, -.04]], `sofa:${w}`);
}
export function armchair(kit, { w = .86 } = {}) { return seat(kit, w, 1, [[.05, -.04, .91, 'amber', -.1, .04]], `armchair:${w}`); }

/* round wooden top on a black wire base */
export function coffeeTable(kit, { r = .42, h = .36 } = {}) {
  const g = new THREE.Group(), t = .026, ring = (R, y) => [new THREE.TorusGeometry(R, .007, 6, 32).rotateX(P2), '#fff', [0, y, 0]];
  put(g, own(kit, 'tableTop', () => { const c = lathe([[0, h - t], [r - .012, h - t], [r, h - t + .01], [r, h - .004], [r - .004, h], [0, h]], 48), p = c.attributes.position; for (let i = 0; i < p.count; i++) c.attributes.uv.setXY(i, p.getX(i), p.getZ(i)); return tint(c, '#ffffff'); }), lit(kit, 'timber'));
  put(g, own(kit, 'tableLegs', () => weld([
    ring(r * .66, .007), ring(r * .78, h - t - .007),
    ...Array.from({ length: 12 }, (_, i) => { const x = Math.cos(i / 6 * Math.PI) * r, z = Math.sin(i / 6 * Math.PI) * r; return [rod([x * .66, .007, z * .66], [x * .78, h - t, z * .78], .0055, 5)]; }),
  ])), kit.mats.black);
  g.add(softShadow(kit, r * 2.5, r * 2.5, { round: true, k: .55 }));
  return g;
}

/* flat-woven rug, 2 mm thin: contact shadows (y = .003) lie on top of it */
export function rug(kit, { w = 2.6, d = 1.8 } = {}) {
  const g = new THREE.Group();
  put(g, own(kit, 'rugMesh', () => {
    const q = rng(8), parts = [], X = w / 2, Z = d / 2, b = .1, fx = X - b, fz = Z - b;
    const quad = (W, D, y, c, x = 0, z = 0, turn = 0, n = 1, m = 1) => {
      const p = new THREE.PlaneGeometry(W, D, n, m).rotateX(-P2).rotateY(turn).translate(x, y, z), a = p.attributes.position; for (let i = 0; i < a.count; i++) p.attributes.uv.setXY(i, a.getX(i), a.getZ(i));
      parts.push([tint(p, c, () => lerp(.9, 1.08, q()))]);
    };
    quad(w, d, .001, '#3d3833'); quad(fx * 2 + .024, fz * 2 + .024, .0015, '#c4b69d'); quad(fx * 2, fz * 2, .002, '#9a8f80', 0, 0, 0, 12, 8);
    const step = .34, k = .62;                             // diamond lattice, woven into the field
    [1, -1].forEach(s => { for (let c = -fx - fz / k + step / 2; c < fx + fz / k; c += step) {
      const a = clamp((-fx - c) * k, -fz, fz), e = clamp((fx - c) * k, -fz, fz), z = (a + e) / 2;
      if (e - a > .02) quad(Math.hypot(e - a, (e - a) / k), .014, .0024, '#6b6154', c + z / k, z * s, -s * Math.atan(k));
    } });
    [[X, Z, -X, Z], [X, -Z, -X, -Z], [X, Z, X, -Z], [-X, Z, -X, -Z]].forEach(([x, z, x2, z2]) => parts.push([rod([x, .004, z], [x2, .004, z2], .004, 5), '#2b2825']));
    return weld(parts);
  }), lit(kit, 'rug'), false);
  return g;
}
