/* GLASS STUDIO — metal fittings of every product. Pure geometry (position + normal), no materials.
   Each factory returns { metal, dark }: "metal" takes the chosen finish, "dark" is black rubber, gaps and sockets, or null.
   Moving fittings return two such pairs. Metres; x runs along the glass, y up, z is the glass normal; t = glass thickness. */
import * as THREE from 'three';

const { PI, sin, cos, min, max, abs, sqrt, atan2, sign } = Math;
const AX = { x: 'yzx', y: 'zxy', z: 'xyz' };             // turning axis -> frame of the builder below
/* polished faces are never dead flat: their normals lean outwards at the rim, not on tiny or metre-long ones */
const lean = (l) => 0.03 * min(1, l / 0.012, 0.25 / l);

class Part {
  constructor() { this.pos = []; this.nor = []; this.idx = []; }
  /* 'pqs' = world axes of the two profile coordinates and of the sweep; dir -1 mirrors the sweep and flips the winding */
  frame(ax = 'xyz', o = [0, 0, 0], dir = 1) {
    [this.a, this.b, this.c] = [...ax].map(q => 'xyz'.indexOf(q));
    this.o = o; this.dir = dir; this.flip = ((this.b - this.a + 3) % 3 === 1) !== (dir > 0);
  }
  v(p, q, s, np, nq, ns) {
    const { pos, nor, a, b, c, o, dir } = this, i = pos.length, k = 1 / sqrt(np * np + nq * nq + ns * ns);
    pos.push(0, 0, 0); nor.push(0, 0, 0);
    pos[i + a] = o[a] + p; pos[i + b] = o[b] + q; pos[i + c] = o[c] + dir * s;
    nor[i + a] = np * k; nor[i + b] = nq * k; nor[i + c] = dir * ns * k;
    return i / 3;
  }
  tri(i, j, k) { if (this.flip) this.idx.push(i, k, j); else this.idx.push(i, j, k); }
  same(i, j) { const p = this.pos; i *= 3; j *= 3; return abs(p[i] - p[j]) + abs(p[i + 1] - p[j + 1]) + abs(p[i + 2] - p[j + 2]) < 1e-7; }
  /* rows x columns of vertices -> strips; collapsed quads become triangles or vanish */
  grid(R, C, at) {
    const id = [];
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) id.push(at(r, c));
    for (let i = 0; i < (R - 1) * C; i++) {
      const a = id[i], b = id[i + 1], d = id[i + C], e = id[i + C + 1];
      if (i % C === C - 1 || this.same(a, e)) continue;
      if (!this.same(a, b) && !this.same(b, e)) this.tri(a, b, e);
      if (!this.same(e, d) && !this.same(d, a)) this.tri(a, e, d);
    }
    return id;
  }
  geo() {
    const f = a => new THREE.Float32BufferAttribute(a, 3);
    return new THREE.BufferGeometry().setAttribute('position', f(this.pos)).setAttribute('normal', f(this.nor)).setIndex(this.idx);
  }
}
const pair = (M, D) => ({ metal: M.geo(), dark: D ? D.geo() : null });

/* path of corners [p, q, radius = 0, steps = 1] -> vertices with exact normals. One step already shades like a true radius */
function outline(pts, closed = true) {
  const n = pts.length, out = [], next = i => (i + 1) % n, prev = i => (i + n - 1) % n;
  if (closed && pts.reduce((s, p, i) => s + p[0] * pts[next(i)][1] - p[1] * pts[next(i)][0], 0) < 0) pts = [...pts].reverse();
  const side = pts.map((p, i) => { const q = pts[next(i)], x = q[0] - p[0], y = q[1] - p[1], l = sqrt(x * x + y * y) || 1; return [x / l, y / l, l]; });
  const cor = pts.map(([, , r = 0], i) => {
    const end = !closed && (!i || i === n - 1), a = side[end ? i && i - 1 : prev(i)], b = end ? a : side[i], turn = a[0] * b[1] - a[1] * b[0], dot = a[0] * b[0] + a[1] * b[1];
    return { a, b, turn, dot, cut: r * abs(turn) / (1 + dot) };
  });
  const tilt = (i) => lean(max(0, side[i][2] - cor[i].cut - cor[next(i)].cut));
  pts.forEach(([x, y, r = 0, k = 1], i) => {
    const { a, b, turn, dot, cut } = cor[i], sg = turn < 0 ? -1 : 1;
    const mp = (a[1] + b[1]) / (1 + dot), mq = -(a[0] + b[0]) / (1 + dot);          // where a sharp corner goes when the outline shrinks
    const put = (p, q, gp, gq, l = 0, d = a) => out.push({ p, q, gp, gq, n: gp + l * d[0], m: gq + l * d[1], cp: x, cq: y, mp, mq, lim: !r ? -1 : sg > 0 ? r + 1e-7 : 9 });
    if (abs(turn) < 1e-6) { put(x, y, a[1], -a[0]); return; }
    const l0 = tilt(prev(i)), l1 = -tilt(i);
    if (!r) { put(x, y, a[1], -a[0], l0); put(x, y, b[1], -b[0], l1, b); return; }
    const phi = sg * atan2(abs(turn), dot), cp = x - a[0] * cut - sg * r * a[1], cq = y - a[1] * cut + sg * r * a[0];
    for (let j = 0; j <= k; j++) {
      const c = cos(phi * j / k), s = sin(phi * j / k), gp = a[1] * c + a[0] * s, gq = a[1] * s - a[0] * c;
      put(cp + sg * r * gp, cq + sg * r * gq, gp, gq, !j ? l0 : j === k ? l1 : 0, j === k ? b : a);
    }
  });
  return out;
}
/* a vertex after the outline has shrunk by d */
const inset = (v, d) => d > v.lim ? [v.cp - d * v.mp, v.cq - d * v.mq] : [v.p - d * v.gp, v.q - d * v.gq];

/* how a sweep ends: rings of [inset, depth below the end, 0 = side normal .. 1 = end normal] */
const flat = [[0, 0, 0], [0, 0, 1]];
const soft = (r, k = 1) => Array.from({ length: k + 1 }, (_, i) => { const a = i / k * PI / 2; return [r * (1 - cos(a)), r * (1 - sin(a)), i / k]; });

/* closed profile swept from a to b along the third axis of the frame; ea / eb = the two ends */
function prism(P, pts, a, b, { ax, o, dir, ea = soft(0.001), eb = ea }) {
  P.frame(ax, o, dir);
  const rows = [...ea.map(([d, h, k]) => [d, a + h, k, -1]).reverse(), ...eb.map(([d, h, k]) => [d, b - h, k, 1])], V = outline(pts), n = V.length;
  const id = P.grid(rows.length, n + 1, (r, c) => {
    const [d, s, k, sg] = rows[r], v = V[c % n], f = k === 1 ? 0.03 : cos(k * PI / 2);                 // end faces are crowned too
    return P.v(...inset(v, d), s, v.n * f, v.m * f, sg * (k ? sin(k * PI / 2) : lean(b - a)));
  });
  [id.slice(0, n), id.slice(-n - 1, -1)].forEach((l, up) => {
    const ids = l.filter((v, i) => !P.same(v, l[(i + 1) % n])), at = ids.map(v => new THREE.Vector2(P.pos[v * 3 + P.a], P.pos[v * 3 + P.b]));
    THREE.ShapeUtils.triangulateShape(at, []).forEach(([i, j, k]) => {
      const area = at[j].clone().sub(at[i]).cross(at[k].clone().sub(at[i]));
      if (abs(area) > 1e-14) P.tri(ids[i], ...(area > 0 === !!up ? [ids[j], ids[k]] : [ids[k], ids[j]]));
    });
  });
}
/* turned part: path of [radius, s, fillet, steps] from the start of the axis to its end. at = [turning axis, origin, direction] */
function turn(P, path, N, [ax = 'z', o, dir] = []) {
  P.frame(AX[ax], o, dir);
  const L = outline(path, false), w = 2 * PI / N;
  P.grid(L.length, N + 1, (r, c) => { const v = L[r], C = cos(c % N * w), S = sin(c % N * w); return P.v(v.p * C, v.p * S, v.q, v.n * C, v.n * S, v.m); });
}

const rect = (p0, p1, q0, q1, r = 0, k = 1) => [[p0, q0, r, k], [p1, q0, r, k], [p1, q1, r, k], [p0, q1, r, k]];
const block = (P, x0, x1, y0, y1, z0, z1, r = 0) => prism(P, rect(x0, x1, y0, y1, r), z0, z1, { ea: r ? soft(r) : flat });
const hexagon = (D, r, s, at) => turn(D, [[r, s], [0, s]], 6, at);
/* socket-head screw: shadow ring, low bevelled head, dark hexagon. o = its seat, dir = the way it looks */
function screw(M, D, o, dir = 1, R = 0.0044, ax = 'z') {
  const at = [ax, o, dir];
  turn(D, [[R + 0.0006, 0.00015], [0, 0.00015]], 14, at);
  turn(M, [[R, 0.0001], [R, 0.0009, 0.0007], [0, 0.0009]], 14, at);
  hexagon(D, R * 0.5, 0.0011, at);
}
/* U-shaped clamp over the edge of a pane, with its rubber lining: half width d, slot of half width i from the mouth (lo)
   to the seat, back at top; lo > top opens it the other way. e = edge of the glass, j = half the space it needs */
const U = (d, i, lo, seat, top, r = 0, k = 2, r2 = r) => [[-d, lo, r, k], [-i, lo, r / 3], [-i, seat], [i, seat], [i, lo, r / 3], [d, lo, r, k], [d, top, r2, k], [-d, top, r2, k]];
function fork(M, D, w, { t, i = t / 2 + 0.001, d, lo, seat, e = 0, top, r = 0.0015, lip = r, j = t / 2 - 0.0001, ax = 'zyx', o, k, ea = soft(r) }) {
  const s = sign(top - lo);
  prism(M, U(d, i, lo, seat, top, lip, k, r), -w, w, { ax, o, ea });
  prism(D, U(i + 0.0002, j, lo + s * 0.0008, e, seat + s * 0.0002), -w + 0.0008, w - 0.0008, { ax, o, ea: flat });
}

/* centred block. Plain edges: from metres away a bevel is under a pixel wide and breaks up into dashes */
export function bar(w, h, d) {
  const M = new Part();
  block(M, -w / 2, w / 2, -h / 2, h / 2, -d / 2, d / 2);
  return pair(M);
}
/* round bar with chamfered ends, centred */
export function rod(r, len, axis = 'x') {
  const M = new Part(), c = min(0.0015, r * 0.3, len * 0.3), h = len / 2;
  turn(M, [[0, -h], [r, -h, c], [r, h, c], [0, h]], r > 0.0085 ? 24 : 14, [axis]);
  return pair(M);
}

/* door handle: two tubes bolted through the glass; origin = glass mid-plane at its centre */
export function pull({ len = 0.34, r = 0.011, gap = 0.035, t = 0.008 }) {
  const M = new Part(), D = new Part(), y = len / 2 - 0.045, p = r * 0.68, w = p + 0.005, h = t / 2;
  [1, -1].forEach(d => {
    turn(M, [[0, -len / 2], [r, -len / 2, 0.0016], [r, len / 2, 0.0016], [0, len / 2]], 26, ['y', [0, 0, d * (h + gap)]]);
    [y, -y].forEach(q => {
      const at = ['z', [0, q, d * h], d];
      turn(D, [[0, -0.0001], [w - 0.0007, -0.0001], [w - 0.0007, 0.0012]], 18, at);
      turn(M, [[w - 0.0012, 0.001], [w, 0.001], [w, 0.0048, 0.0011], [p, 0.0048], [p, gap]], 18, at);
      turn(M, [[0.005, -h], [0.005, 0]], 12, at);
    });
  });
  return pair(M, D);
}

/* shower-door hinge; origin = pivot axis in the glass plane, the glass starts at x = 0.006. A fixed barrel sits in a notch of the leaf,
   which turns on it with a knuckle above and below */
export function hinge({ t = 0.008, mode = 'wall' }) {
  const F = new Part(), FD = new Part(), L = new Part(), LD = new Part(), glass = mode === 'glass';
  const H = 0.045, B = 0.02, W = 0.052, i = t / 2 + 0.0008;                               // half height, half barrel, reach, plate inside
  const h = i + min(0.0048, max(0.003, 0.01 - i)), n = h + 0.0012, m = B + 0.0008, k = h - 0.0004;   // half depth, notch, knuckle
  const round = { ax: 'xzy', ea: soft(0.0008) };
  /* clamp plate on one face of the glass, its rubber from x0 to x1 */
  const plate = (M, D, dir, pts, x0, x1) => { prism(M, pts, i, h, { dir, ea: flat, eb: soft(0.0014) }); prism(D, rect(x0, x1, -H + 0.0009, H - 0.0009), t / 2 - 0.0001, i + 0.0001, { dir, ea: flat }); };
  [1, -1].forEach(d => {
    plate(L, LD, d, [[0, -H], [W, -H, 0.002, 2], [W, H, 0.002, 2], [0, H], [0, m], [n, m], [n, -m], [0, -m]], n, W - 0.0009);
    prism(L, [[0.0057, -k], [0.0057, k], [-k, k, k, 6], [-k, -k, k, 6]], ...(d > 0 ? [B + 0.0013, H - 0.0004] : [0.0004 - H, -B - 0.0013]), round);
    screw(L, LD, [0.034, d * 0.026, -h], -1);
    turn(FD, [[h - 0.0014, -0.0002], [h - 0.0014, 0.0016]], 20, ['y', [0, d * B, 0], d]);
  });
  /* fixed side: barrel with its tail, then a wall plate or two more clamp plates */
  const xf = glass ? -1.19 * h - 0.0012 : -0.0144, tail = xf - (glass ? 0.008 : 0.0006);
  prism(F, [[tail, -h + 0.0016], [-0.0004, -h], [h, -h, h, 6], [h, h, h, 6], [-0.0004, h], [tail, h - 0.0016]], -B, B, round);
  if (!glass) prism(F, rect(-0.025, 0.025, -H, H, 0.002, 2), -0.018, xf, { ax: 'zyx', ea: flat, eb: soft(0.0017) });
  [1, -1].forEach(d => {
    if (glass) { plate(F, FD, d, rect(-W, xf, -H, H, 0.0015), -W + 0.0009, xf); screw(F, FD, [-0.034, d * 0.026, -h], -1); }
    else [-1, 1].forEach(q => screw(F, FD, [xf, d * 0.033, q * 0.0155], 1, 0.0042, 'x'));
  });
  return { fixed: pair(F, FD), leaf: pair(L, LD) };
}
/* patch pivot for a door that turns about an axis inside its own width; origin = axis at floor level */
export function pivot({ t = 0.008 }) {
  const F = new Part(), FD = new Part(), L = new Part(), LD = new Part(), d = max(0.015, t / 2 + 0.009);
  turn(F, [[0.027, 0], [0.027, 0.004, 0.0008], [0.0075, 0.004], [0.0075, 0.0085]], 32, ['y']);
  turn(FD, [[0.0115, 0.0044], [0.0115, 0.0082]], 20, ['y']);
  fork(L, LD, 0.045, { t, d, lo: 0.05, seat: 0.0116, e: 0.012, top: 0.0078 });
  [1, -1].forEach(q => [-0.027, 0.027].forEach(x => screw(L, LD, [x, 0.0305, q * d], q)));
  return { fixed: pair(F, FD), leaf: pair(L, LD) };
}

/* square wall clamp; origin = wall surface at the glass mid-plane, glass towards +x */
export function clampWall({ t = 0.008 }) {
  const M = new Part(), D = new Part(), d = t / 2 + 0.007;
  fork(M, D, 0.0225, { t, d, lo: 0.045, seat: 0.0065, e: 0.0068, top: 0, ax: 'zxy' });
  screw(M, D, [0.0245, 0, -d], -1, 0.0052);
  return pair(M, D);
}
/* 90° glass-to-glass connector; origin = the corner line, panes run to -x and -z */
export function clampCorner({ t = 0.008 }) {
  const M = new Part(), D = new Part(), g = t / 2, i = g + 0.001, d = i + 0.0055, w = 0.045, h = 0.0225, r = 0.0015;
  /* an angle: legs from the corner (a, a) to -w, the inner faces at b */
  const angle = (P, a, b, h, w, r, ea) => prism(P, [[a, a, r * 2, 2], [-w, a, r], [-w, b], [b, b], [b, -w], [a, -w, r]], -h, h, { ax: 'xzy', ea });
  [1, -1].forEach(q => { angle(M, q * d, q * i, h, w, r, soft(r)); angle(D, q * (i + 0.0001), q * (g - 0.0001), h - 0.0009, w - 0.0009, 0, flat); });
  screw(M, D, [-0.0285, 0, -d], -1, 0.0048); screw(M, D, [-d, 0, -0.0285], -1, 0.0048, 'x');
  return pair(M, D);
}

/* flat track 30 x 10 mm along x, centred, with a stop at each end; the carriages run on its upper edge */
export function slideRail(len) {
  const M = new Part(), D = new Part(), h = len / 2;
  block(M, -h, h, -0.015, 0.015, -0.005, 0.005);
  [-1, 1].forEach(s => {
    const x = s * (h - 0.017);
    block(M, x - 0.009, x + 0.009, 0.0045, 0.0375, -0.0092, 0.0092, 0.0015);
    turn(D, [[0.0058, 0], [0.0058, 0.0062, 0.0014], [0, 0.0062]], 14, ['x', [x - s * 0.0088, 0.0268, 0], -s]);
    screw(M, D, [x, 0.0268, 0.0092], 1, 0.0042);
  });
  return pair(M, D);
}
/* carriage of a sliding pane; origin = wheel axis, the wheel runs at z = 0 on a radius of 30 mm (rail centre 45 mm below),
   the axle goes through the pane at z = off */
export function roller({ t = 0.008, off = 0.028 }) {
  const W = new Part(), WD = new Part(), M = new Part(), D = new Part();
  /* wheel: two flanges beside a dark tread, web with five holes, bearing hub */
  turn(WD, [[0.03, -0.0057], [0.03, 0.0057]], 28);
  [1, -1].forEach(d => {
    const at = ['z', [0, 0, 0], d];
    turn(W, [[0.0294, 0.0056], [0.0336, 0.0062], [0.0336, 0.0082, 0.0008], [0.0268, 0.0082, 0.0007], [0.0268, 0.0035], [0.0125, 0.0035], [0.0125, 0.0086, 0.0008], [0.004, 0.0086]], 28, at);
    turn(WD, [[0.0089, 0.0088], [0.004, 0.0088]], 16, at);
    for (let i = 0; i < 5; i++) turn(WD, [[0.0044, 0.0037], [0, 0.0037]], 10, ['z', [0.0197 * sin(i * PI * 0.4), 0.0197 * cos(i * PI * 0.4), 0], d]);
  });
  /* body: rear nut, sleeve, clamp discs on both faces of the pane, bevelled cap */
  const a = off - t / 2, b = off + t / 2, g = 0.001;
  turn(M, [[0, -0.0129], [0.0068, -0.0129, 0.0009], [0.0068, a - 0.005], [0.0165, a - 0.005, 0.001], [0.0165, a - g]], 24);
  turn(M, [[0.0055, a], [0.0055, b]], 12);
  turn(D, [[0.0158, a - g], [0.0158, a + 0.0001], [0, a + 0.0001]], 24);
  turn(D, [[0, b - 0.0001], [0.0158, b - 0.0001], [0.0158, b + g]], 24);
  turn(M, [[0, b + g], [0.0165, b + g], [0.0165, b + g + 0.0088, 0.0026], [0, b + g + 0.0088]], 24);
  hexagon(D, 0.0046, b + g + 0.009);
  return { wheel: pair(W, WD), body: pair(M, D) };
}
/* guide on the floor, the glass slides through its slot */
export function floorGuide({ t = 0.008 }) {
  const M = new Part(), D = new Part(), i = t / 2 + 0.0024;
  fork(M, D, 0.022, { i, d: i + 0.0058, lo: 0.021, seat: 0.0052, e: 0.0056, top: 0, j: i - 0.0018 });
  return pair(M, D);
}

/* point fixing: barrel back to the wall, bevelled cap in front; origin = glass mid-plane */
export function standoff({ t = 0.0215, gap = 0.032 }) {
  const M = new Part(), D = new Part(), N = 32, h = t / 2, g = 0.0015, s = gap - 0.0062, back = ['z', [0, 0, -h], -1], front = ['z', [0, 0, h]];
  turn(M, [[0, g], [0.025, g, 0.0012], [0.025, s], [0.0236, s], [0.0236, s + 0.0011], [0.025, s + 0.0011], [0.025, gap]], N, back);
  turn(M, [[0, g], [0.028, g, 0.0006], [0.028, g + 0.011, 0.0034], [0, g + 0.011]], N, front);
  turn(D, [[0.0238, s], [0.0238, s + 0.0011]], N, back);
  [[back, 0.0242], [front, 0.0268]].forEach(([at, r]) => turn(D, [[0, -0.0001], [r, -0.0001], [r, g]], 24, at));
  hexagon(D, 0.0069, g + 0.0112, front);
  turn(M, [[0.007, -h], [0.007, h]], 12);
  return pair(M, D);
}
/* floor post; origin = floor at the glass mid-plane, glass from y = 0.05 + foot. foot raises the slot (stair treads) */
export function spigot({ t = 0.0215, foot = 0 }) {
  const M = new Part(), D = new Part(), i = t / 2 + 0.0016, d = max(0.022, i + 0.0078), w = 0.026, on = { ax: 'xzy', ea: flat };
  prism(M, rect(-0.05, 0.05, -0.05, 0.05, 0.003, 2), 0, 0.008, { ...on, eb: soft(0.0022) });
  prism(D, rect(-w - 0.0008, w + 0.0008, -d - 0.0008, d + 0.0008), 0.006, 0.0083, on);
  fork(M, D, w, { t, i, d, lo: 0.17 + foot, seat: 0.048 + foot, e: 0.05 + foot, top: 0.005, r: 0.002, ea: soft(0.002, 2) });
  [0.086, 0.136].forEach(y => screw(M, D, [0, y + foot, d], 1, 0.006));
  return pair(M, D);
}
/* base channel along x, centred, on the floor over a shadow gap; the glass stands in it from y = 0.022 */
export function shoe(len, { t = 0.0215 }) {
  const M = new Part(), D = new Part(), e = len / 2, d = 0.0375, h = 0.115, y = 0.009;
  fork(M, D, e, { t, i: min(t / 2 + 0.009, d - 0.006), d, lo: h, seat: 0.02, e: 0.022, top: y, r: 0, ea: flat });
  block(D, -e, e, 0.0003, y + 0.001, 0.003 - d, d - 0.003);
  [1, -1].forEach(q => prism(M, rect(-d, d, y, h), e, e + 0.003, { ax: 'zyx', dir: q, ea: flat }));
  return pair(M, D);
}

/* round tube 42.4 mm, square tube 40 mm or a slim cap over the glass edge; along x, centred. Every end cap adds 6 mm.
   Upper edges are soft (4 mm), the lower ones sharp: a radius on the underside is a hair-thin silhouette that sparkles from 5 m */
export function handrail(kind, len, { t = 0.0215 }) {
  const M = new Part(), D = new Part(), h = len / 2, i = t / 2 + 0.002, o = kind === 'cap' ? max(0.017, i + 0.003) : 0.02;
  if (kind === 'round') {
    const R = 0.0212, N = 16;                              // narrower strips at the silhouette would glitter from afar
    turn(M, [[R, -h], [R, h]], N, ['x']);
    [1, -1].forEach(s => {
      const at = ['x', [s * h, 0, 0], s];
      turn(D, [[R - 0.0008, 0], [R - 0.0008, 0.001]], N, at);
      turn(M, [[0, 0.0009], [R, 0.0009], [R, 0.006, 0.002], [0, 0.006]], N, at);
    });
    return pair(M, D);
  }
  const b = kind === 'cap' ? -0.018 : -o, y = b + (kind === 'cap' ? 0.028 : 0.04), sec = e => [[-o + e, b + e], [o - e, b + e], [o - e, y - e, 0.004, 3], [-o + e, y - e, 0.004, 3]];
  if (kind === 'cap') fork(M, D, h, { t, i, d: o, lo: b, seat: 0.002, top: y, r: 0.004, lip: 0, k: 3, ea: flat });
  else prism(M, sec(0), -h, h, { ax: 'zyx', ea: flat });
  [1, -1].forEach(s => {
    const at = { ax: 'zyx', o: [s * h, 0, 0], dir: s, ea: flat };
    prism(D, sec(0.0008), 0, 0.001, at);
    prism(M, sec(0), 0.0009, 0.006, { ...at, eb: soft(0.0015) });
  });
  return pair(M, D);
}
/* bracket carrying a rail above the glass; origin = middle of the glass top edge, rail axis at y = rise */
export function saddle(kind, { t = 0.0215, rise = 0.075 }) {
  const M = new Part(), D = new Part(), i = t / 2 + 0.0012, d = i + 0.0048, w = 0.021, y1 = 0.0072;
  fork(M, D, w, { t, i, d, lo: -0.026, seat: 0.0012, top: y1 });
  screw(M, D, [0, -0.0125, d], 1, 0.0046);
  if (kind === 'square') {                                 // everything square: a flat blade and a plate as wide as the tube
    const y = rise - 0.02;
    block(M, -0.012, 0.012, y1 - 0.001, y - 0.004, -0.005, 0.005, 0.001);
    block(M, -0.03, 0.03, y - 0.005, y + 0.0002, -0.016, 0.016, 0.001);
    return pair(M, D);
  }
  const R = 0.0212, yc = rise - R - 0.004, a = 0.95, c = cos(a), s = sin(a), l = 0.0025;    // cradle: an arc of +-a around the tube, short lips
  turn(M, [[0.0115, y1 - 0.001], [0.0115, y1 + 0.0022, 0.0008], [0.0075, y1 + 0.0022], [0.0075, yc + 0.0033]], 20, ['y']);
  const lip = (r, q) => [q * (r * s + l * c), rise - r * c + l * s, 0.001], top = r => [0, rise - r / c, r, 8];
  prism(M, [lip(R + 0.004, -1), top(R + 0.004), lip(R + 0.004, 1), lip(R, 1), top(R), lip(R, -1)], -0.022, 0.022, { ax: 'zyx' });
  return pair(M, D);
}

/* office-door patch: cover plates on both faces of the lower hinge-side corner; the door turns about x = 0.055 */
export function patch({ t = 0.01 }) {
  const M = new Part(), D = new Part(), i = t / 2 + 0.001, w = 0.16, h = 0.052;
  [1, -1].forEach(dir => {
    prism(D, rect(0.001, w - 0.001, 0.001, h - 0.001), t / 2 - 0.0001, i + 0.0046, { dir, ea: flat });    // rubber and, 3 mm further out, the shadow gap
    prism(M, rect(0, w, 0, h, 0.0015), i, i + 0.0035, { dir, ea: flat });
    prism(M, rect(0, w, 0, h, 0.0015), i + 0.0043, i + 0.0105, { dir, ea: flat, eb: soft(0.0016, 2) });
  });
  block(M, -0.0006, w * 0.6, -0.0006, h * 0.6, -t / 2 - 0.0005, t / 2 + 0.0005);
  turn(M, [[0, -0.008], [0.009, -0.008, 0.0008], [0.009, 0.001]], 18, ['y', [0.055, 0, 0]]);
  return pair(M, D);
}
/* stabiliser bar: rosette on the wall (origin), 19 mm tube along +x, clamp over the top edge (y = 0) of a pane at x = len */
export function stay(len, { t = 0.008 }) {
  const M = new Part(), D = new Part(), R = 0.0095, d = t / 2 + 0.0075, b = len - d;
  turn(M, [[0.026, 0], [0.026, 0.005, 0.0012], [0.0135, 0.005], [0.0135, 0.013, 0.001], [R, 0.013], [R, b - 0.0062], [0.0125, b - 0.0062, 0.0008], [0.0125, b]], 28, ['x']);
  fork(M, D, 0.019, { t, d, lo: -0.026, seat: 0.0012, top: 0.0135, ax: 'xyz', o: [len, 0, 0] });
  screw(M, D, [len + d, -0.0095, 0], 1, 0.0048, 'x');
  return pair(M, D);
}
