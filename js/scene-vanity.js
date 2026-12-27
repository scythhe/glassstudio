/* GLASS STUDIO — vanity corner around the mirrors (metres, y up; back wall z = 0, left wall x = 0, right wall x = 3.3).
   The picture people judge is the reflection: a calm dark room with a dusk window on the left, lit shelves
   and a framed alcove with a bulb on the wall opposite. From the default camera the mirror shows the left wall
   from z = 1.8 on and the opposite wall up to about x = 1.6. */
import * as THREE from 'three';
import { P2, RW, RH, LED, lerp, ss, lin, lamp, strip, even, bake, crease, cuts, Faces, tint, slab, grain, rod, lathe, ring, loft, card, mat, lit, aim, bulb, ceiling, bottle, towel, finish } from './room-kit.js';
import { merge } from './materials3d.js';
import { lit as paint } from './props-base.js';
import { dracaena, shrub } from './props-green.js';

const D = 3.8, LAMPS = [[0.42, 0.52, 0.55], [1.24, 0.52, 0.5], [2.06, 0.52, 0.5], [2.88, 0.52, 0.55], [0.72, 2.1, 0.5], [2.58, 2.1, 0.4], [0.62, 3.42, 0.5], [2.5, 3.42, 0.6]];
const WIN = { z0: 1.95, z1: 3.05, y0: 0.3, y1: 2.32 };                                  // dusk window in the left wall
const SH = { x0: 0.26, x1: 0.98, y0: 0.42, n: 4, h: 0.475, d: 0.3 };                    // shelves, one light map for all compartments
const AL = { x0: 1.2, x1: 3.02, y1: 2.32, d: 0.35 };                                    // alcove behind the black framed door
const TOP = 0.88, CAB = { x0: 0.75, x1: 2.55, z: 0.52 };
const BLUE = lin('#7898b0');
const SLOT = 2.75;                                                                       // LED line in the right wall, seen in the mirror from the left
const BULB = [0.17, 1.45, 3.62];                                                         // in the far corner, out of reach of the camera

/* light of the window: a few points of the pane, each shining straight into the room */
const sky = k => ({ c: BLUE, f(p, n) {
  let s = 0;
  for (const y of [0.7, 1.3, 1.9]) {
    const x = -0.06 - p[0], dy = y - p[1], dz = 2.5 - p[2], r2 = x * x + dy * dy + dz * dz;
    s += Math.max(0, x * n[0] + dy * n[1] + dz * n[2]) * -x / (r2 * r2 + 0.02);
  }
  return s * k;
} });
const glow = { c: lin('#ffb060'), f(p, n) { const x = BULB[0] - p[0], y = BULB[1] - p[1], z = BULB[2] - p[2], r2 = x * x + y * y + z * z + 0.01; return 0.2 * Math.max(0, x * n[0] + y * n[1] + z * n[2]) / r2 ** 1.5; } };
const light = kit => kit.own('vanity:light', () => {
  const all = LAMPS.map(([x, z, k]) => lamp(x, z, 9 * k)), win = sky(0.7), dim = even(0.05), near = all.slice(0, 4);
  return bake([
    { name: 'back', ax: 'z', s: 1, at: 0, box: [0, RW, 0, RH], w: 80, h: 64, e: [...near, even(0.26), win] },
    { name: 'left', ax: 'x', s: 1, at: 0, box: [0, D, 0, RH], w: 96, h: 66, e: [all[0], all[4], glow, dim] },
    { name: 'far', ax: 'z', s: -1, at: D, box: [0, RW, 0, RH], w: 80, h: 64, e: [all[7], glow, win, dim] },
    { name: 'floor', ax: 'y', s: 1, at: 0, box: [0, RW, 0, D], w: 50, h: 58, e: [...all, win, glow] },
    { name: 'ceil', ax: 'y', s: -1, at: RH, box: [0, RW, 0, D], w: 32, h: 36, e: [even(0.3), sky(0.3), glow] },
    { name: 'right', ax: 'x', s: -1, at: RW, box: [0, D, 0, RH], w: 70, h: 48, e: [all[3], all[5], all[7], win, dim, even(p => 5 * Math.exp(-Math.hypot(p[2] - SLOT, 0.04) / 0.26) * ss(0.2, 0.5, p[1]) * ss(2.45, 2.1, p[1]), LED)] },
    { name: 'alcove', ax: 'z', s: -1, at: D + AL.d, box: [AL.x0, AL.x1, 0, AL.y1], w: 66, h: 72, e: [lamp(1.62, D + 0.12, 5), lamp(2.6, D + 0.12, 7)] },
    { name: 'cell', ax: 'z', s: -1, at: 0, box: [0, SH.x1 - SH.x0, 0, SH.h], w: 32, h: 32, e: [strip(0.01, 0.71, SH.h - 0.02, -0.2, 2.2, -0.8, 0.6)] },
    { name: 'top', ax: 'y', s: 1, at: TOP, box: [CAB.x0, CAB.x1, 0, CAB.z], w: 40, h: 14, e: near },
    { name: 'none', ax: 'z', s: 1, at: 0, box: [0, 1, 0, 1], w: 2, h: 2, e: [] },
  ], true);
});
const row = i => SH.y0 + i * SH.h + 0.012;                                               // top of shelf i

/* ---------------- what the room is built from: each function fills a bag of geometry, one list per material ---------------- */
function shell(B, lm) {
  const w = new Faces(lm), V = cuts(0, RH, 0.8, 1.9), ao = b => (u, v) => crease(u) * crease(b - u) * crease(v, 0.3, 0.55) * crease(RH - v, 0.12, 0.8);
  w.add('z', 1, 0, cuts(0, RW, 1, 1.7, 2.3), V, { ao: ao(RW), area: 'back' });
  w.add('x', 1, 0, cuts(0, D, 1, WIN.z0, WIN.z1), cuts(0, RH, WIN.y0, WIN.y1), { ao: ao(D), area: 'left', skip: [[WIN.z0, WIN.z1, WIN.y0, WIN.y1]] });
  w.add('x', -1, RW, cuts(0, D, 1, 1.9, 2.8), V, { ao: ao(D), area: 'right' });
  const sy1 = SH.y0 + SH.n * SH.h;
  w.add('z', -1, D, cuts(0, RW, SH.x0, SH.x1, AL.x0, AL.x1), cuts(0, RH, SH.y0, sy1, AL.y1), { ao: ao(RW), area: 'far', skip: [[SH.x0, SH.x1, SH.y0, sy1], [AL.x0, AL.x1, 0, AL.y1]] });
  // a box sunk into the opposite wall; side walls take a column of the light map of its back
  const recess = (x0, x1, y0, y1, d, area, r) => {
    const q = a => crease(a, r, 0.5), map = [x0, x1, y0, y1], side = { area, map: [x0 - 0.1, x0 + 0.5, y0, y1], ao: u => lerp(0.75, 0.4, (u - D) / d) }, U = [x0, x0 + r, x1 - r, x1], H = [y0, y0 + r, y1 - r, y1];
    w.add('z', -1, D + d, U, H, { area, map, ao: (u, v) => q(u - x0) * q(x1 - u) * q(v - y0) });
    w.add('x', 1, x0, [D, D + d], H, side); w.add('x', -1, x1, [D, D + d], H, side);
    w.add('y', 1, y0, U, [D, D + d], { area, map: [x0, x1, D - 0.3, D + d + 0.6], ao: (u, v) => lerp(0.9, 0.5, (v - D) / d) });
  };
  for (let i = 0; i < SH.n; i++) recess(SH.x0, SH.x1, SH.y0 + i * SH.h, SH.y0 + (i + 1) * SH.h, SH.d, 'cell', 0.06);
  recess(AL.x0, AL.x1, 0, AL.y1, AL.d, 'alcove', 0.2);
  B.wall.push(w.geo());
  const f = new Faces(lm), fa = (u, v) => crease(u, 0.4) * crease(RW - u, 0.4) * crease(v, 0.4) * crease(D - v, 0.4);
  f.add('y', 1, 0, cuts(0, RW, 1, 1.7, 2.3), cuts(0, D, 1, 1.9, 2.8), { ao: fa, area: 'floor' });
  B.floor.push(f.geo());

  /* dusk window: hills under a fading sky between two sheer curtains, all painted into one glowing sheet */
  const { z0, z1, y0, y1 } = WIN, bar = (a, b, c, d, x = 0.012) => B.black.push(slab(-0.1, x, a, b, c, d, 0.003));
  B.emit.push(tint(new THREE.PlaneGeometry(z1 - z0, y1 - y0, 48, 30).rotateY(P2).translate(-0.09, (y0 + y1) / 2, (z0 + z1) / 2), BLUE, (x, y, z) => {
    const c = ss(0.24, 0.3, Math.abs(z - 2.5)), hill = 0.92 + 0.1 * Math.sin(z * 5) + 0.03 * Math.sin(z * 17);
    const out = (0.1 + 0.34 * Math.exp(-(((y - 1) / 0.5) ** 2))) * lerp(0.22, 1, ss(hill - 0.07, hill + 0.07, y)), sheer = 0.17 * (0.7 + 0.3 * Math.sin(z * 62 + 2 * Math.sin(z * 19))) * lerp(0.5, 1, ss(2.4, 1, y));
    return lerp(out, sheer, c);
  }));
  bar(y0 - 0.03, y0, z0 - 0.03, z1 + 0.03, 0.05); bar(y1, y1 + 0.03, z0 - 0.03, z1 + 0.03); [z0 - 0.03, z1].forEach(z => bar(y0, y1, z, z + 0.03));
  bar(y0, y1, 2.485, 2.515, -0.05);

  // shelves
  for (let i = 0; i <= SH.n; i++) {
    const y = SH.y0 + i * SH.h; B.black.push(slab(SH.x0 - 0.012, SH.x1 + 0.012, y - 0.012, y + 0.012, D - 0.006, D + SH.d, 0.003));
    if (i) B.emit.push(tint(slab(SH.x0 + 0.01, SH.x1 - 0.01, y - 0.024, y - 0.013, D + 0.085, D + 0.1, 0.001), lin('#ffcf96', 6)));
  }
  [SH.x0 - 0.012, SH.x1].forEach(x => B.black.push(slab(x, x + 0.012, SH.y0, sy1, D - 0.006, D + 0.02, 0.003)));

  /* alcove: black frame with a door, a floating bench */
  const post = (a, b, c, d) => B.black.push(slab(a, b, c, d, D - 0.035, D + 0.005, 0.003)), mid = 2.12;
  [AL.x0 - 0.02, mid, AL.x1 - 0.015].forEach(x => post(x, x + 0.035, 0, AL.y1)); post(AL.x0 - 0.02, AL.x1 + 0.02, AL.y1 - 0.02, AL.y1 + 0.02); post(AL.x0, AL.x1, 0, 0.03);
  B.black.push(rod([mid - 0.06, 0.85, D - 0.05], [mid - 0.06, 1.35, D - 0.05], 0.009, 12));
  B.timber.push(tint(grain(slab(AL.x0, AL.x1, 0.42, 0.47, D + 0.03, D + AL.d, 0.004), 0), '#7d7064'));
  B.emit.push(tint(slab(RW - 0.004, RW + 0.01, 0.4, 2.2, SLOT - 0.006, SLOT + 0.006, 0.001), lin('#ffcf96', 6)));

  /* a bare bulb in the corner, the small warm light of the reflection */
  const [bx, by, bz] = BULB;
  B.black.push(rod([bx, by + 0.09, bz], [bx, RH, bz], 0.0025, 6), rod([bx, by + 0.045, bz], [bx, by + 0.1, bz], 0.017, 16, 0.012), rod([bx, RH - 0.02, bz], [bx, RH, bz], 0.045, 24));
  B.emit.push(tint(lathe([[0, -0.055], [0.022, -0.048], [0.037, -0.022], [0.036, 0.004], [0.02, 0.034], [0.014, 0.05]], 20, BULB), lin('#ffb765'), (x, y) => lerp(5, 1.2, ss(0.01, 0.06, Math.abs(y - by + 0.01)))));
}
/* what stands on the shelves and lies on the bench */
function goods(B) {
  const sz = D + 0.14;
  [[0.4, 3, 0.036, 0.2], [0.51, 3, 0.03, 0.16], [0.8, 1, 0.036, 0.21], [0.69, 1, 0.032, 0.17]].forEach(([x, i, r, h]) => bottle(B, [x, row(i), sz, r, h, 1, -1.9]));
  ['#b9ab98', '#8c7d6d', '#a89a88'].forEach((c, i) => towel(B, c, 0.3, 0.2, 0.02, [0.46, row(2) + i * 0.043, sz], Math.PI, 5 + i));
  ['#6f6458', '#b9ab98'].forEach((c, i) => towel(B, c, 0.34, 0.2, 0.022, [0.62, row(0) + i * 0.047, sz], Math.PI, 11 + i));
  const jar = (x, y, z, r, h) => B.enamel.push(tint(lathe([[0, 0], [r * 0.6, 0], [r * 0.95, h * 0.25], [r, h * 0.45], [r * 0.8, h * 0.75], [r * 0.4, h * 0.92], [r * 0.45, h], [r * 0.36, h], [r * 0.3, h * 0.9], [0, h * 0.85]], 26, [x, y, z]), '#171615'));
  jar(0.8, row(3), sz, 0.065, 0.2); jar(0.43, row(1), sz, 0.075, 0.15);
  towel(B, '#a89a88', 0.36, 0.24, 0.03, [2.62, 0.47, D + 0.19], Math.PI, 21);
}
/* basin on a floating cabinet of black oak */
function basin(B, lm) {
  const c0 = CAB.x0, c1 = CAB.x1, cm = (c0 + c1) / 2, cz = 0.325, zf = CAB.z - 0.012, oak = (g, c, k) => B.timber.push(tint(grain(g, 0, k), c));
  const t = new Faces(lm), tu = cuts(c0, c1), soft = (u, v) => 1 - 0.5 * Math.exp(-(Math.hypot(Math.max(0, Math.abs(u - cm) - 0.2), Math.max(0, Math.abs(v - cz) - 0.13)) / 0.05)), stone = { area: 'top', map: [c0, c1, -9, 0.6] };
  t.add('y', 1, TOP, Array.from({ length: 37 }, (_, i) => c0 + i * 0.05), Array.from({ length: 14 }, (_, i) => i * 0.04), { ao: soft, area: 'top' });
  t.add('z', 1, CAB.z, tu, [TOP - 0.04, TOP], stone);
  t.add('x', 1, c1, [0, CAB.z], [TOP - 0.04, TOP], stone); t.add('x', -1, c0, [0, CAB.z], [TOP - 0.04, TOP], stone);
  const top = t.geo(), uv = top.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) - 0.15);   // slab joints left and right of the basin
  B.floor.push(top);
  B.black.push(slab(c0 + 0.02, c1 - 0.02, 0.36, TOP - 0.035, 0, zf - 0.025, 0.002));                   // the dark body shows in the gaps between the drawers
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) oak(slab(i ? cm + 0.002 : c0 + 0.005, i ? c1 - 0.005 : cm - 0.002, 0.36 + j * 0.236, 0.58 + j * 0.236, zf - 0.025, zf, 0.002), '#2f3032', i * 0.7 + j * 0.31);
  [c0 + 0.005, c1 - 0.023].forEach((x, i) => oak(slab(x, x + 0.018, 0.36, 0.82, 0, zf - 0.027, 0.002), '#28292b', i));
  const br = (x, z, r, y) => ring(cm, cz, x, z, r, TOP + y, 7);
  B.enamel.push(tint(loft([br(0.2, 0.125, 0.05, 0), br(0.206, 0.131, 0.055, 0.004), br(0.226, 0.151, 0.06, 0.06), br(0.232, 0.157, 0.062, 0.112), br(0.231, 0.156, 0.061, 0.1155), br(0.227, 0.152, 0.057, 0.117), br(0.223, 0.148, 0.053, 0.1155), br(0.221, 0.146, 0.051, 0.111),
    br(0.216, 0.141, 0.05, 0.06), br(0.205, 0.13, 0.05, 0.034), br(0.18, 0.105, 0.045, 0.021), br(0.13, 0.07, 0.04, 0.0165), br(0.03, 0.03, 0.028, 0.014)]), '#1c1c1d'));
  B.black.push(rod([cm, TOP + 0.013, cz], [cm, TOP + 0.02, cz], 0.021, 20));
  const ty = TOP + 0.15, tz = 0.1;                                                                      // tap: must stay below the lower edge of the mirror
  B.black.push(rod([cm, TOP, tz], [cm, TOP + 0.006, tz], 0.027, 24), rod([cm, TOP, tz], [cm, ty + 0.014, tz], 0.0195, 24), slab(cm - 0.015, cm + 0.015, ty - 0.02, ty, tz, tz + 0.165, 0.004), rod([cm, ty - 0.026, tz + 0.148], [cm, ty - 0.018, tz + 0.148], 0.01, 14), slab(cm - 0.008, cm + 0.008, ty + 0.016, ty + 0.022, tz - 0.012, tz + 0.07, 0.002));
  bottle(B, [2.24, TOP, 0.21, 0.035, 0.19, 1, 1.1]); bottle(B, [2.35, TOP, 0.27, 0.029, 0.15, 1, 0.8]);
  B.pad.push(card('y', TOP + 0.001, 2.29, 0.25, 0.32, 0.26), card('y', 0.003, cm, 0.3, 1.9, 0.9), card('z', 0.0015, cm, 0.6, 2, 0.75));
}
/* tall mirrors: free wall, only a bench along the left wall */
function bench(B) {
  const slat = (...b) => B.timber.push(tint(grain(slab(...b, 0.004), 2, b[0]), '#8a7462'));
  [0.1, 0.225, 0.35].forEach(x => slat(x, x + 0.115, 0.4, 0.44, 0.85, 1.75)); [0.95, 1.6].forEach(z => B.black.push(slab(0.12, 0.445, 0, 0.4, z, z + 0.04, 0.003)));
  ['#b9ab98', '#8c7d6d', '#a89a88'].forEach((c, i) => towel(B, c, 0.32, 0.26, 0.024, [0.28, 0.44 + i * 0.05, 1.08], P2, 31 + i));
  B.pad.push(card('y', 0.003, 0.28, 1.3, 0.6, 1.2));
}

const PARTS = { shell, goods, basin, bench };
/* geometry of one part, made once and merged per material */
const packed = (kit, name) => kit.own('vanity:' + name, () => {
  const B = Object.fromEntries(['wall', 'floor', 'black', 'emit', 'amber', 'label', 'terry', 'timber', 'pad', 'enamel'].map(k => [k, []])); PARTS[name](B, light(kit));
  for (const k in B) if (B[k].length > 1) B[k] = [merge(B[k])];
  return B;
});
const bush = kit => shrub(kit, { r: 0.19, seed: 2 }), palm = kit => dracaena(kit, { h: 1.6, seed: 5, pot: 'black' });

export function* vanityPrep(kit) {
  kit.mats.stoneWall; yield; kit.mats.stoneFloor; yield; for (const q = light(kit).todo; q.length;) { q.shift()(); yield; } for (const k of ['terry', 'timber', 'label']) { mat(kit, k); yield; }
  for (const k of ['leaf', 'earth']) { paint(kit, k); yield; }
  bush(kit); yield; palm(kit); yield; for (const k in PARTS) { packed(kit, k); yield; }
}

export function vanityRoom(kit) {
  const lm = light(kit), L = kit.lights; lm.todo.splice(0).forEach(f => f());                 // what the prep did not get to
  const place = (name, g, shadow, more) => {
    const add = (...a) => { const m = kit.add(...a); g.add(m); return m; }, { wall, floor, ...B } = packed(kit, name); for (const k in B) B[k] = [...B[k]];
    if (wall[0]) add(wall[0], lit(kit, 'wall', 'vanity', lm), shadow, true); if (floor[0]) add(floor[0], lit(kit, 'floor', 'vanity', lm), shadow, true);
    more?.(B); finish({ ...kit, add }, B); return g;
  };
  const green = (o, g, x, y, z, size = 1, turn = 0) => { o.position.set(x, y, z); o.scale.setScalar(size); o.rotation.y = turn; g.add(o); };
  place('shell', kit.g, false, B => ceiling(kit, lm, 'vanity', D, LAMPS, 0, B)); place('goods', kit.g);
  green(palm(kit), kit.g, 0.36, 0, 3.4, 0.6, 1); green(bush(kit), kit.g, 0.82, row(2), D + 0.14, 0.68);
  const vanity = place('basin', new THREE.Group(), true), tall = place('bench', new THREE.Group(), true); kit.g.add(vanity, tall);
  green(bush(kit), vanity, 0.97, TOP, 0.31, 0.92, 2); green(palm(kit), tall, 0.42, 0, 0.42, 1, 0.6);

  /* light: a soft downlight models the basin, one keeps the opposite side alive, the bulb and the window add their colour */
  kit.scene.background = new THREE.Color('#0b0a0a'); kit.scene.environmentIntensity = 0.32;
  L.hemi.color.set('#cfdcf0'); L.hemi.groundColor.set('#2a2622'); L.hemi.intensity = 0.22;
  aim(L.key, '#fff0e0', 11, [2.2, RH - 0.03, 1.35], [1.6, 0.7, 0.2], 0.75, 7);
  aim(L.fill, '#ffe2c2', 3.5, [1.1, RH - 0.03, 2.3], [0.9, 0.9, D], 0.9, 6);
  bulb(L.niche, '#ffb060', 0.35, [BULB[0] + 0.08, BULB[1], BULB[2] - 0.08], 2.4);
  bulb(L.pend, '#86a6c4', 0.8, [0.25, 1.5, 2.5], 3.4);
  return { vanity, tall };
}
