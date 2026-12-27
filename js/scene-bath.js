/* GLASS STUDIO — bathroom around the shower enclosures (metres, y up; back wall z = 0, left wall x = 0, right wall x = 3.3). */
import * as THREE from 'three';
import { P2, RW, RH, clamp, lerp, ss, lin, lamp, strip, even, bake, crease, cuts, Faces, tint, move, slab, grain, rod, tube, lathe, ring, loft, card, mosaic, lit, mat, aim, bulb, ceiling, cove, bottle, towel, hanging, finish } from './room-kit.js';
import { dracaena } from './props-green.js';

const RD = 4.6, WASH = [[0.3, 0.3, 1], [1.2, 0.3, 0.85], [2.1, 0.3, 0.62], [3, 0.3, 0.5], [0.3, 1.2, 0.62], [0.3, 2.1, 0.42], [0.3, 3, 0.3], [3, 1.2, 0.4], [3, 2.1, 0.3]];
const NI = { y0: 1.08, y1: 1.42, d: 0.115 };               // niche beside the shower column
const TUB = { x: 1.7, z: 0.76, y: 0.556, lip: 0.012, foot: 0.07 };   // lip: the enamel stands out over the stone; foot: height of the recessed plinth

/* ---------------- baked light ---------------- */
const areas = tub => {
  const all = WASH.map(([x, z, k]) => lamp(x, z, 15 * k)), cv = strip(0, RW, RH + 0.02, 0.05, 2.2), cw = strip(0, RW, RH + 0.03, 0.17, 4.6), bounce = even(p => 0.5 * Math.exp(-Math.hypot(p[0] - 0.6, p[2] - 0.6) / 1.2) * ss(1.9, 0, p[1]));
  const out = [
    { name: 'back', ax: 'z', s: 1, at: 0, box: [0, RW, 0, RH], w: 136, h: 112, e: [...all.slice(0, 5), cv, cw, bounce] },
    { name: 'floor', ax: 'y', s: 1, at: 0, box: [0, RW, 0, RD], w: 72, h: 100, e: all },
    { name: 'left', ax: 'x', s: 1, at: 0, box: [0, RD, 0, RH], w: 150, h: 92, e: [all[0], ...all.slice(4, 7), bounce] },
    { name: 'ceil', ax: 'y', s: -1, at: RH, box: [0, RW, 0, RD], w: 48, h: 64, e: [even(p => 0.5 + 2.4 * Math.exp(-p[2] / 0.22) + 1.1 * Math.exp(-Math.hypot(p[0] - 0.7, p[2] - 0.8) / 1.1))] },
    { name: 'right', ax: 'x', s: -1, at: RW, box: [0, RD, 0, RH], w: 96, h: 56, e: [all[3], ...all.slice(7)] },
    { name: 'cell', ax: 'z', s: 1, at: 0, box: [0, 0.44, 0, 0.34], w: 44, h: 48, e: [strip(0.01, 0.43, 0.335, 0.1, 1.15)] },
    { name: 'none', ax: 'z', s: 1, at: 0, box: [0, 1, 0, 1], w: 2, h: 2, e: [] },
  ];
  if (tub) {
    // LED under the tub: one line along the front, one round the corner (the same strip with x and z swapped)
    const { x, z, y, lip, foot } = TUB, a = strip(0, x - 0.07, foot, z - 0.06, 4, -0.8, 0.6), b = strip(0, z - 0.06, foot, x - 0.07, 2.6, -0.8, 0.6), up = even(p => 0.12 + 0.7 * Math.exp((foot - p[1]) / 0.09));
    out[1].e = [...all, a, { c: b.c, f: (p, n) => b.f([p[2], p[1], p[0]], [n[2], n[1], n[0]]) }];
    out.push({ name: 'front', ax: 'z', s: 1, at: z - lip, box: [0, x, foot, y], w: 84, h: 30, e: [...all, up] }, { name: 'end', ax: 'x', s: 1, at: x - lip, box: [0, z, foot, y], w: 40, h: 30, e: [...all, up] });
  }
  return out;
};
const light = (kit, tub) => kit.own('bath:light:' + (tub ? 'tub' : 'bath'), () => bake(areas(tub), true));
const plant = kit => dracaena(kit, { h: 1.42, seed: 3, pot: 'white' });
const floorShade = (u, v) => crease(u, 0.4) * crease(RW - u, 0.4) * crease(v, 0.4) * crease(RD - v, 0.4);

/* right side: stool with towels, towel on a rail. The same for every type, so it is kept */
const pair = f => [-1, 1].forEach(f);
const furniture = kit => kit.own('bath:furniture', () => {
  const B = { black: [], terry: [], timber: [], pad: [] }, pad = (...a) => B.pad.push(card(...a));
  const sx = 2.98, sz = 0.72, wood = (x, y, z, dx, dy, dz, ax, off, c, shade) => B.timber.push(tint(grain(slab(sx + x - dx, sx + x + dx, y - dy, y + dy, sz + z - dz, sz + z + dz, 0.003), ax, off), c, shade));
  for (let i = -2; i < 3; i++) wood(0, 0.436, i * 0.061, 0.19, 0.011, 0.027, 0, i * 0.13, '#ffffff', (x, y, z, n) => (n < -0.5 ? 0.4 : 1));
  pair(s => {
    wood(s * 0.155, 0.4075, 0, 0.014, 0.0175, 0.145, 2, 0, '#b0a090'); wood(0, 0.141, s * 0.115, 0.15, 0.011, 0.009, 0, 0.3, '#b8a898');
    pair(t => { wood(s * 0.155, 0.2125, t * 0.12, 0.015, 0.2125, 0.015, 1, 0.2 + s * 0.1 + t * 0.05, '#ffffff', (x, y) => lerp(0.55, 1, ss(0, 0.25, y))); pad('y', 0.0034, sx + s * 0.155, sz + t * 0.12, 0.1, 0.1); });
  });
  pad('y', 0.003, sx, sz, 0.56, 0.48);
  towel(B, '#b9ab98', 0.3, 0.23, 0.021, [sx, 0.447, sz], 0.1, 5); towel(B, '#8c7d6d', 0.29, 0.225, 0.02, [sx - 0.004, 0.491, sz + 0.002], 0.02, 9);
  const ty = 1.42, tx = RW - 0.075;
  B.black.push(rod([tx, ty, 0.42], [tx, ty, 1.06], 0.0085, 14)); [0.45, 1.03].forEach(z => B.black.push(rod([tx, ty, z], [RW, ty, z], 0.0075, 12), rod([RW - 0.007, ty, z], [RW, ty, z], 0.02, 20)));
  B.terry.push(hanging('#c4b6a2', 0.4, 0.62, 0.5, 0.0095, 3).rotateY(-P2).translate(tx, ty, 0.72));
  pad('x', RW - 0.0012, 0.72, ty - 0.3, 0.52, 0.8);
  return B;
});

export function* bathPrep(kit, { tub = false } = {}) {
  kit.mats.stoneWall; yield;
  kit.mats.stoneFloor; yield;
  const { todo } = light(kit, tub); while (todo.length) { todo.shift()(); yield; }
  ['terry', 'timber', 'amber'].forEach(k => mat(kit, k)); yield;
  mat(kit, 'label'); if (!tub) mosaic(kit); yield;
  furniture(kit); yield;
  plant(kit); yield;
}

/* ---------------- the room, without anything that follows the size sliders ---------------- */
export function bathRoom(kit, { head, tub = false }) {
  const id = tub ? 'tub' : 'bath', lm = light(kit, tub), L = kit.lights;
  lm.todo.splice(0).forEach(f => f());
  const B = { black: [], emit: [], amber: [], label: [], terry: [], timber: [], rubber: [], pad: [], enamel: [] };
  const pipe = (a, b, r, n, r2) => B.black.push(rod(a, b, r, n, r2)), pad = (...a) => B.pad.push(card(...a));
  const nx0 = head - 0.12, nx1 = head + 0.23, cx = Math.max(0.165, head - 0.23);         // niche, shower column. The side pane of the smallest cabin still meets a flat wall

  /* shell */
  const w = new Faces(lm), f = new Faces(lm), D = cuts(0, RD, 1, 1.8, 2.8), V = cuts(0, RH, NI.y0, NI.y1, 0.8, 1.9);
  const ao = b => (u, v) => crease(u) * crease(b - u) * crease(v, 0.3, 0.55) * crease(RH - v, 0.12, 0.8);
  w.add('z', 1, 0, cuts(0, RW, nx0, nx1, 1, 1.7, 2.3), V, { ao: ao(RW), area: 'back', skip: [[nx0, nx1, NI.y0, NI.y1]] });
  w.add('x', 1, 0, D, V, { ao: ao(RD), area: 'left' });
  w.add('x', -1, RW, D, V, { ao: ao(RD), area: 'right' });
  w.add('z', -1, RD, cuts(0, RW), cuts(0, RH), { ao: ao(RW) });
  // niche: LED light from its upper front edge
  const q = d => crease(d, 0.05, 0.6), side = { area: 'cell', map: [-1, 1, NI.y0, NI.y1], ao: u => (u < -0.05 ? 0.6 : 0.9) };
  w.add('z', 1, -NI.d, [nx0, nx0 + 0.05, nx1 - 0.05, nx1], [NI.y0, NI.y0 + 0.05, NI.y1], { area: 'cell', map: [nx0, nx1, NI.y0, NI.y1], ao: (u, v) => q(u - nx0) * q(nx1 - u) * q(v - NI.y0) });
  w.add('x', 1, nx0, [-NI.d, 0], [NI.y0, NI.y1], side); w.add('x', -1, nx1, [-NI.d, 0], [NI.y0, NI.y1], side);
  w.add('y', 1, NI.y0, [nx0, nx1], [-NI.d, -0.05, 0], { area: 'cell', map: [nx0, nx1, -0.35, 0.65], ao: (u, v) => (v < -0.08 ? 0.6 : 1) });
  w.add('y', -1, NI.y1, [nx0, nx1], [-NI.d, 0], { ao: () => 0.5 });
  if (tub) bathtub(B, w);
  kit.add(w.geo(), lit(kit, 'wall', id, lm), false, true);
  f.add('y', 1, 0, cuts(0, RW, 1, 1.7, 2.3), D, { ao: floorShade, area: 'floor' });
  kit.add(f.geo(), lit(kit, 'floor', id, lm), false, true);
  ceiling(kit, lm, id, RD, [...WASH, [1.2, 1.2, 1], [2.1, 1.9, 0.8]], 0.062, B);
  cove(B, 0, RW, 0.062);

  /* niche: black trim, LED strip, bottles */
  const tr = 0.007, trim = (x0, x1, y0, y1) => B.black.push(slab(x0, x1, y0, y1, -0.004, 0.0022, 0.0008));
  trim(nx0 - tr, nx1 + tr, NI.y1, NI.y1 + tr); trim(nx0 - tr, nx1 + tr, NI.y0 - tr, NI.y0); trim(nx0 - tr, nx0, NI.y0, NI.y1); trim(nx1, nx1 + tr, NI.y0, NI.y1);
  B.emit.push(tint(slab(nx0 + 0.004, nx1 - 0.004, NI.y1 - 0.011, NI.y1 - 0.002, -0.02, -0.008, 0.001), lin('#ffcf96', 9)));
  [[0.125, -0.062, 0.029, 0.165, 0.9], [0.215, -0.058, 0.026, 0.145, 0.5]].forEach(([x, z, r, h, turn]) => bottle(B, [nx0 + x, NI.y0, z, r, h, 1, turn]));

  /* shower column: thermostat, slide bar with hand shower, hose, rain head on its own arm */
  const [my, top, hy, lo] = tub ? [0.86, 1.78, 1.56, 0.63] : [1, 1.95, 1.7, 0.5], z = 0.056;
  pipe([cx, my + 0.05, z], [cx, top, z], 0.0095, 16);
  [my + 0.08, top - 0.03].forEach(y => { pipe([cx, y, 0], [cx, y, z], 0.008, 12); pipe([cx, y, 0], [cx, y, 0.006], 0.019, 20); pipe([cx, y - 0.016, z], [cx, y + 0.016, z], 0.0135, 16); });
  pipe([cx - 0.08, my, z], [cx + 0.08, my, z], 0.021, 22); pipe([cx, my - 0.045, z], [cx, my, z], 0.0105, 14);
  pair(s => {
    const a = cx + s * 0.055; pipe([a, my, 0], [a, my, z], 0.012, 14); pipe([a, my, 0], [a, my, 0.007], 0.031, 26);
    pipe([cx + s * 0.082, my, z], [cx + s * 0.132, my, z], 0.0235, 24); pipe([cx + s * 0.104, my + 0.02, z], [cx + s * 0.104, my + 0.032, z], 0.0045, 10);
  });
  // hand shower, leaning out of its holder and turned a little into the room
  const along = k => [0, 0.12 - 0.68 * k, 0.05 + 0.733 * k];
  [[[0, -0.14, -0.0325], [0, 0.1, 0.03], 0.0095, 16, 0.0125], [along(-0.012), along(0.004), 0.036, 28, 0.052], [along(0.004), along(0.012), 0.052, 28], [[0, 0.085, 0.026], along(-0.01), 0.0125, 14, 0.03]]
    .forEach(a => B.black.push(move(rod(...a), [cx, hy, z + 0.052], [0, 0.42, 0])));
  pipe([cx, hy - 0.026, z], [cx, hy + 0.026, z], 0.0165, 18); pipe([cx, hy, z], [cx + 0.018, hy + 0.004, z + 0.042], 0.011, 14); pipe([cx + 0.02, hy - 0.016, z + 0.044], [cx + 0.026, hy + 0.018, z + 0.055], 0.0165, 18);
  const hx = cx - 0.014, hz = z + 0.021;
  B.black.push(tube([[hx, hy - 0.14, hz], [hx + 0.002, hy - 0.19, hz - 0.004], [cx + 0.045, hy - 0.42, z + 0.052], [cx + 0.082, my + 0.02, z + 0.05], [cx + 0.085, lerp(my, lo, 0.6), z + 0.034], [cx + 0.044, lo, z + 0.016], [cx + 0.006, lerp(my, lo, 0.62), z + 0.004], [cx, my - 0.1, z], [cx, my - 0.04, z]], 0.0068, 80, 8));
  // rain head
  const ry = 2.165, rz = 0.31, a = 0.14, ay = ry + 0.066;
  B.black.push(slab(head - a, head + a, ry, ry + 0.009, rz - a, rz + a, 0.002), lathe([[0, 0.03], [0.013, 0.03], [0.015, 0.018], [0.034, 0.002], [0.034, 0]], 22, [head, ry + 0.009, rz]));
  pipe([head, ay, 0], [head, ay, 0.008], 0.03, 26);
  B.black.push(tube([[head, ay, 0], [head, ay, 0.1], [head, ay, rz - 0.05], [head, ay - 0.007, rz - 0.015], [head, ay - 0.024, rz], [head, ay - 0.046, rz]], 0.0105, 26, 12));
  for (let i = 0; i < 81; i++) B.rubber.push(new THREE.CircleGeometry(0.0034, 6).rotateX(P2).translate(head + (i % 9 - 4) * 0.0295, ry - 0.0008, rz + ((i / 9 | 0) - 4) * 0.0295));
  pad('z', 0.0012, cx + 0.015, (my + top) / 2 - 0.02, 0.13, top - my + 0.1); pad('z', 0.0014, cx + 0.01, my - 0.03, 0.4, 0.17); pad('z', 0.0012, head, ry + 0.045, 0.12, 0.12);

  const p = plant(kit); p.position.set(2.56, 0, 0.42); p.rotation.y = 0.6; kit.g.add(p);
  const more = furniture(kit); for (const k in more) B[k].push(...more[k]);
  finish(kit, B);

  /* light: a warm downlight in front of the enclosure models everything from the right, a second one keeps the
     room behind the camera alive; washers and cove are in the light map */
  kit.scene.background = new THREE.Color('#0b0a0a'); kit.scene.environmentIntensity = 0.42;
  L.hemi.color.set('#dbe4f2'); L.hemi.groundColor.set('#2a2622'); L.hemi.intensity = 0.4;
  aim(L.key, '#fff0e0', 27, [1.2, RH - 0.03, 1.2], tub ? [0.64, 0.3, 0.32] : [0.36, 0.3, 0.38], 0.86, 8);
  aim(L.fill, '#ffeedd', 14, [2.1, RH - 0.03, 1.9], [2, 0, 0.9], 0.9, 8);
  bulb(L.niche, '#ffc182', 0.32, [head + 0.055, NI.y1 - 0.05, 0.02], 0.8);
}

/* rounded bathtub in the corner, stone clad, on a recessed plinth with an LED line; w: the wall faces, they carry the stone */
function bathtub(B, w) {
  const { x: X, z: Z, y: Y, lip, foot } = TUB, wx = 0.78, wz = 0.372, V = [foot, 0.12, 0.3, 0.45, 0.5, Y - 0.02];
  // enamel from the lip over the flat rim down into the bowl: [left, right, back, front, corner radius, height]
  const skin = loft([
    [0, X, 0, Z, 0.006, Y - 0.028], [0, X, 0, Z, 0.006, Y - 0.005], [0.002, X - 0.002, 0.002, Z - 0.002, 0.006, Y - 0.001], [0.006, X - 0.006, 0.006, Z - 0.006, 0.006, Y],
    [0.066, 1.634, 0.051, 0.7, 0.134, Y], [0.072, 1.628, 0.057, 0.694, 0.13, Y - 0.0015], [0.079, 1.62, 0.064, 0.687, 0.126, Y - 0.007], [0.084, 1.612, 0.069, 0.682, 0.124, Y - 0.018], [0.087, 1.605, 0.072, 0.679, 0.124, Y - 0.036],
    [0.11, 1.53, 0.084, 0.664, 0.14, 0.32], [0.14, 1.45, 0.1, 0.646, 0.155, 0.2], [0.175, 1.4, 0.125, 0.62, 0.165, 0.158], [0.23, 1.33, 0.17, 0.575, 0.16, 0.135], [0.34, 1.22, 0.25, 0.494, 0.1, 0.127],
  ].map(([x0, x1, z0, z1, r, y]) => ring((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, r, y, 8)));
  B.enamel.push(tint(skin, '#fff6ea', (x, y) => lerp(0.8, 1, ss(0.13, 0.5, y))));
  B.black.push(lathe([[0, 0.007], [0.03, 0.007], [0.034, 0.003], [0.034, 0]], 26, [wx, 0.127, wz]), rod([wx, 0.45, 0.06], [wx, 0.451, 0.083], 0.029, 26));   // waste, overflow
  const sx = 0.44, sy = 0.74;                              // wall spout between column and niche
  B.black.push(rod([sx, sy, 0], [sx, sy, 0.007], 0.03, 26), tube([[sx, sy, 0], [sx, sy, 0.1], [sx, sy, 0.135], [sx, sy - 0.012, 0.16], [sx, sy - 0.04, 0.167]], 0.0135, 20, 14));
  B.pad.push(card('z', 0.0013, sx, sy - 0.02, 0.17, 0.17));
  // stone cladding; the plinth behind its lower edge glows from the LED above it
  const ao = (u, v) => crease(Y - 0.028 - v, 0.07, 0.5) * crease(u, 0.2, 0.7);
  w.add('z', 1, Z - lip, cuts(0, X - lip), V, { area: 'front', ao }); w.add('x', 1, X - lip, cuts(0, Z - lip), V, { area: 'end', ao });
  B.emit.push(tint(slab(0, X - 0.07, 0, foot, 0, Z - 0.06, 0.001), '#ffc488', (x, y) => lerp(0.9, 3.4, y / foot)));
}

/* the part of a floor with x + z below c: the front of the corner cabin runs across the corner */
function trim(geo, c) {
  const g = geo.toNonIndexed(), P = g.attributes.position, A = Object.entries(g.attributes), O = A.map(() => []), over = i => P.getX(i) + P.getZ(i) - c;
  for (let i = 0; i < P.count; i += 3) {
    const q = [];                                            // corners of what is left of the triangle: on the edge a-b, share k of the way
    for (let j = 0; j < 3; j++) { const a = i + j, b = i + (j + 1) % 3, s = over(a), t = over(b); if (s <= 0) q.push([a, a, 0]); if (s * t < 0) q.push([a, b, s / (s - t)]); }
    for (let j = 2; j < q.length; j++) [q[0], q[j - 1], q[j]].forEach(([a, b, k]) => A.forEach(([, v], n) => { for (let m = 0; m < v.itemSize; m++) O[n].push(lerp(v.array[a * v.itemSize + m], v.array[b * v.itemSize + m], k)); }));
  }
  A.forEach(([name, v], n) => g.setAttribute(name, new THREE.Float32BufferAttribute(O[n], v.itemSize))); return g;
}
/* flush shower floor with its own small tiles, a fine metal joint and the drain: follows the size sliders live.
   foot.cut: x + z along the front of a corner cabin */
export function bathSpan(kit, { foot }) {
  const x0 = Math.max(0, foot.x - foot.w / 2), x1 = Math.min(RW, foot.x + foot.w / 2), z1 = foot.z + foot.d / 2, lm = light(kit, false), B = { steel: [], black: [] };
  const e = 0.003, z = 0.085, h = 0.032, plate = (k, y, a, b, c, d) => B[k].push(slab(a, b, 0, y, c, d, 0.0004));
  const c = foot.cut, floor = new Faces(lm).add('y', 1, 0.0015, cuts(x0, x1), cuts(0, z1), { ao: floorShade, area: 'floor' }).geo(), xc = c ? c - z1 : x1, zc = c ? c - x1 : z1, len = Math.hypot(x1 - xc, z1 - zc);
  kit.add(c ? trim(floor, c) : floor, lit(kit, 'field', 'bath', lm), false, true);
  if (c) B.steel.push(move(slab(-len / 2, len / 2, 0, 0.002, 0, e, 0.0004), [(xc + x1) / 2, 0, (z1 + zc) / 2], [0, P2 / 2, 0]));
  plate('steel', 0.002, x0, xc + e, z1, z1 + e); plate('steel', 0.002, x1, x1 + e, 0, zc); if (x0 > 0) plate('steel', 0.002, x0 - e, x0, 0, z1 + e);
  const dw = clamp(foot.w - 0.3, 0.4, 1) / 2, dx = clamp(foot.x, x0 + dw + 0.06, x1 - dw - 0.06);
  pair(s => plate('steel', 0.002, dx - dw - e, dx + dw + e, z + s * 0.0335 - e / 2, z + s * 0.0335 + e / 2));
  plate('black', 0.0019, dx - dw, dx + dw, z - h, z + h);
  finish(kit, B);
}
