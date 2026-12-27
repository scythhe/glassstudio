/* GLASS STUDIO — props for the 3D scenes: plants, pots and planters. */
import * as THREE from 'three';
import { TAU, lerp, clamp, ss, rng, lit, own, put, tint, weld, soft, bar, tube, lathe, softShadow } from './props-base.js';

/* all blades of a plant go into one buffer: each has its own gravity curve and colours, and it is still a single draw call */
const blade = t => (.5 + .5 * ss(0, .42, t)) * (1 - t ** 2.7);
const oval = t => Math.sin(Math.PI * t ** .8) ** .85;
const needle = t => 1 - .92 * t ** 1.7;
const even = () => 1;
const rgb = c => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; };
const mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
class Foliage {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.i = []; }
  /* a blade from (x, y, z) towards azimuth az / elevation el, bent down by about `sag` radians; flat (fold 0) or a V section. Returns its path */
  blade(x, y, z, az, el, { len, wid, sag = 0, seg = 6, fold = .4, roll = 0, turn = 0, prof = blade, cols, dim = .4, reach = .45 }) {
    const { p, n, uv, c, i } = this, st = len / seg, path = [], m = fold ? 3 : 2;
    let v = p.length / 3, w0 = prof(0);
    for (let k = 0; k <= seg; k++) {
      const t = k / seg, ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el), cr = Math.cos(roll * t), sr = Math.sin(roll * t);
      const S = [-sa * cr - se * ca * sr, ce * sr, ca * cr - se * sa * sr], U = [-se * ca * cr + sa * sr, ce * cr, -se * sa * cr - ca * sr];
      const w = wid / 2 * prof(t), f = fold * (1 - .4 * t), cf = Math.cos(f), sf = Math.sin(f), cn = Math.cos(f + .2), sn = Math.sin(f + .2);
      const q = t < .5 ? mix(cols[0], cols[1], t * 2) : mix(cols[1], cols[2], t * 2 - 1), a = dim + (1 - dim) * ss(0, reach, t);
      for (let j = 0; j < m; j++) {
        const s = fold ? 1 - j : 1 - 2 * j, e = Math.abs(s);
        p.push(x + S[0] * w * s * cf + U[0] * w * e * sf, y + S[1] * w * s * cf + U[1] * w * e * sf, z + S[2] * w * s * cf + U[2] * w * e * sf);
        n.push(U[0] * (s ? cn : 1) - S[0] * s * sn, U[1] * (s ? cn : 1) - S[1] * s * sn, U[2] * (s ? cn : 1) - S[2] * s * sn);
        uv.push(.5 - s / 2, t); c.push(q[0] * a, q[1] * a, q[2] * a);
      }
      if (k < seg) {                                       // pointed ends need one triangle instead of two
        const w1 = prof((k + 1) / seg);
        for (let j = 0; j < m - 1; j++) { if (w0 > 1e-4) i.push(v + j + 1, v + j, v + j + m + 1); if (w1 > 1e-4) i.push(v + j, v + j + m, v + j + m + 1); }
        v += m; w0 = w1;
      }
      path.push([x, y, z, az, el]);
      x += ce * ca * st; y += se * st; z += ce * sa * st;
      el = Math.max(-1.45, el - sag / seg * (.4 + 1.2 * t) * Math.max(.3, ce)); az += turn / seg;
    }
    return path;
  }
  done() {
    const g = new THREE.BufferGeometry();
    for (const [name, a] of [['position', this.p], ['normal', this.n], ['uv', this.uv], ['color', this.c]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, name === 'uv' ? 2 : 3));
    return g.setIndex(this.i);
  }
}

/* point, azimuth and elevation at t = 0..1 of a path */
const at = (path, t) => { const k = Math.min(path.length - 1.01, t * (path.length - 1)), j = k | 0; return path[j].map((v, i) => lerp(v, path[j + 1][i], k - j)); };
/* turned pot: a curve through [radius / R, height / H], a real wall and a rounded lip; returns the geometry plus where the soil goes */
const CUP = [[.6, 0], [.75, .025], [.87, .1], [.92, .27], [.965, .6], [1, .95]], BOWL = [[.56, 0], [.68, .012], [1.08, .24], [1.23, .52], [1.14, .82], [.97, .97]];
function potGeo(R, H, curve) {
  const t = Math.max(.007, R * .075), pts = [[0, .003], ...new THREE.SplineCurve(curve.map(([x, y]) => new THREE.Vector2(x * R, y * H))).getPoints(18).map(q => [q.x, q.y])], [x, y] = pts[19];
  for (let i = 1; i <= 6; i++) { const a = i / 6 * Math.PI; pts.push([x - t / 2 + Math.cos(a) * t / 2, y + Math.sin(a) * t * .55]); }
  pts.push([x - t * 1.05, y - H * .05], [x - t * 1.2, y - H * .2]);
  const top = y + t * .55, g = lathe(pts, 48, 1);
  tint(g, '#ffffff', (px, py, pz, ny, i) => i % pts.length > 24 ? lerp(.22, 1, ss(top - H * .16, top, py)) : lerp(.5, 1, ss(0, H * .32, py)));
  g.userData.keep = true;
  return { g, rim: x - t, soil: top - H * .09 };
}
/* uneven soil with some bark; f(u, v) maps the square -1..1 into the pot */
function soil(r, y, n, f, lumps) {
  const g = new THREE.PlaneGeometry(1, 1, n, n), p = g.attributes.position, uv = g.attributes.uv, parts = [[g, '#2f251d']];
  for (let i = 0; i < p.count; i++) { const [x, z] = f(p.getX(i) * 2, -p.getY(i) * 2); p.setXYZ(i, x, y + (r() - .5) * .012, z); uv.setXY(i, x, z); }
  g.computeVertexNormals();
  for (let i = 0; i < lumps; i++) {
    const [x, z] = f((r() * 2 - 1) * .95, (r() * 2 - 1) * .95), s = lerp(.005, .013, r());
    parts.push([new THREE.IcosahedronGeometry(s, 0).scale(1, .55, .6 + r() * .6), ['#4c3e31', '#2a211a', '#74654f'][r() * 3 | 0], [x, y + s * .3, z], [r(), r() * 6, r()]]);
  }
  return parts;
}
const disc = R => (u, v) => { const a = Math.max(Math.abs(u), Math.abs(v)), l = Math.hypot(u, v) || 1; return [u * a / l * R, v * a / l * R]; };
/* a whole plant: grow(foliage) adds the blades and returns soil and canes for `weld` */
function plant(kit, id, pot, mat, grow, shadow) {
  const g = new THREE.Group(), S = kit.own('props:' + id, () => {
    const F = new Foliage(), wood = weld(grow(F)), leaves = F.done();
    wood.userData.keep = leaves.userData.keep = true; return { wood, leaves };
  });
  put(g, pot, lit(kit, mat)); put(g, S.wood, lit(kit, 'earth'), false); put(g, S.leaves, lit(kit, 'leaf'));
  if (shadow) g.add(softShadow(kit, ...shadow));
  return g;
}

/* tall dracaena as on the brand photos: a few canes whose folded blades merge into one spiky column */
export function dracaena(kit, { h = 1.5, seed = 1, pot = 'white', shadow = true } = {}) {
  const q = kit.low ? .66 : 1, H = clamp(h * .235, .1, .42), R = H * .5;
  const P = kit.own(`props:pot:cyl:${H.toFixed(3)}`, () => potGeo(R, H, CUP));
  return plant(kit, `dracaena:${h}:${seed}`, P.g, pot, F => {
    const r = rng(seed), sy = P.soil, parts = soil(r, sy, 10, disc(P.rim * .99), 26);
    const L = h * .235, n = h < .8 ? 3 : 4, a0 = r() * TAU, pale = rgb('#8a9a48');
    for (let k = 0; k < n; k++) {
      const a = a0 + k * 2.4 + (r() - .5) * .5, top = sy + (h - sy - L * .72) * lerp(...[[1, 1], [.72, .86], [.5, .66], [.3, .44]][k], r()), lean = lerp(.03, .1, r()) * (k ? 1.8 : .5) * h * .5;
      const b0 = P.rim * (k ? .42 : .12), bx = Math.cos(a) * b0, bz = Math.sin(a) * b0, wob = (r() - .5) * .04 * h;
      const at = t => [bx + Math.cos(a) * lean * t ** 1.4 + wob * Math.sin(t * Math.PI), lerp(sy - .02, top, t), bz + Math.sin(a) * lean * t ** 1.4 - wob * Math.sin(t * 4)];
      parts.push([tube([0, .25, .5, .75, 1].map(at), h * .0095, 9, 8), '#75664f']);
      const N = Math.round([78, 64, 50, 38][k] * q), low = [.2, .24, .3, .42][k];
      for (let i = 0; i < N; i++) {                        // i climbs the cane: old arching leaves below, the upright spear on top
        const t = i / (N - 1), [x, y, z] = at(lerp(low, 1, t ** .85)), young = ss(.8, 1, t), old = ss(.3, 0, t);
        const c = mix(mix(rgb('#122c10'), rgb('#315a20'), r()), rgb('#749436'), young * .36 + r() ** 3 * .25);
        F.blade(x, y, z, i * 2.39996 + (r() - .5) * .4, lerp(.62, 1.36, ss(0, 1.05, t)) + (r() - .5) * .28, {
          len: L * lerp(.82, 1.12, r()) * (1 - .06 * young) * (1 - .15 * old), wid: h * lerp(.034, .043, r()) * (1 - .14 * young), sag: lerp(2.1, .7, t) * lerp(.7, 1.25, r()),
          seg: 8, fold: lerp(.35, .65, r()), roll: (r() - .5) * .8, turn: (r() - .5) * .4, cols: [mix(pale, c, .5), c, mix(c, rgb('#9db04c'), .16 + r() * .36)], dim: lerp(.24, .5, t),
        });
      }
      if (k < 2) for (let i = 0; i < 5; i++) r();          // keeps the seeds' familiar shapes
    }
    return parts;
  }, shadow && [R * 3, R * 3, { round: true, k: .75 }]);
}

/* long planter with ornamental grass, `grass` high above the rim */
export function grassBox(kit, { w = 1.2, d = .3, h = .45, grass = .55, color = 'black', seed = 1 } = {}) {
  const T = .022, id = `${w}:${d}:${h}`, y = h - .04;
  const box = own(kit, `planter:${id}`, () => {            // four walls, darker near the floor, over a recessed foot
    const wall = (a, b, x, z) => [tint(soft(a, h - .014, b, .004, { ny: 6 }), '#ffffff', (X, Y) => lerp(.62, 1, ss(-h / 2, -h * .1, Y))), 0, [x, h / 2 + .007, z]], X = (w - T) / 2, Z = (d - T) / 2;
    return weld([wall(w, T, 0, Z), wall(w, T, 0, -Z), wall(T, d - T * 1.8, X, 0), wall(T, d - T * 1.8, -X, 0), [bar(w - .05, .03, d - .05), '#1c1c1c', [0, .016, 0]]]);
  });
  return plant(kit, `grass:${id}:${grass}:${seed}`, box, color, F => {
    const r = rng(seed + 40), W = w / 2 - T - .015, D = d / 2 - T - .015, n = Math.ceil(w / .2), N = kit.low ? 43 : 78, B = kit.low ? 40 : 92;
    const straw = ['#84753f', '#b09a5c', '#cdb77e'].map(rgb), plume = ['#a78d66', '#a78d66', '#d9c49e'].map(rgb);
    for (let k = 0; k < n; k++) {
      const cx = lerp(-W, W, (k + .5) / n) + (r() - .5) * .05, cz = (r() - .5) * D * .7, tone = r(), size = grass * lerp(.84, 1.06, r());
      for (let i = 0; i < N; i++) {
        const o = r() * TAU, s = Math.sqrt(r()), x = clamp(cx + Math.cos(o) * s * .08, -W, W), z = clamp(cz + Math.sin(o) * s * .065, -D, D), out = r();
        const c = mix(rgb('#375620'), rgb('#7c9238'), clamp(tone * .45 + r() * .6));
        F.blade(x, y - .01, z, o + (r() - .5) * 1.2, lerp(1.5, 1, out), { len: size * lerp(.6, 1.14, r()), wid: lerp(.005, .0085, r()), sag: lerp(.5, 1.9, out * .6 + r() * .4), seg: 5, fold: 0, prof: needle, roll: (r() - .5) * 2, cols: r() < .13 ? straw : [mix(c, rgb('#26361a'), .5), c, mix(c, rgb('#bfae62'), .5)], dim: .22, reach: .5 });
      }
      for (let i = 0; i < 2; i++) {                    // feathery seed heads: single-triangle bristles round the stem
        const path = F.blade(cx + (r() - .5) * .09, y, cz, r() * TAU, lerp(1.48, 1.2, r()), { len: size * lerp(1.04, 1.3, r()), wid: .0035, sag: lerp(.3, 1.1, r()), seg: 9, fold: 0, prof: even, cols: straw, dim: .4 });
        for (let b = 0; b < B; b++) {
          const f = b / (B - 1), [X, Y, Z, , el] = at(path, lerp(.72, 1, f));
          F.blade(X, Y, Z, b * 2.39996, Math.min(1.1, el), { len: .034 * Math.sin(Math.PI * lerp(.14, .97, f)) ** .6 * lerp(.75, 1.25, r()), wid: .0036, seg: 1, fold: 0, prof: t => 1 - t, cols: plume, dim: 1 });
        }
      }
    }
    return soil(r, y, 10, (u, v) => [u * (w / 2 - T), v * (d / 2 - T)], 30);
  }, [w + .34, d + .34, { k: .8 }]);
}

/* small round leafy plant in a bowl pot; r is the radius of the foliage */
export function shrub(kit, { r = .3, seed = 1, pot = 'black', shadow = true } = {}) {
  const R = r * .5, H = r * .9;
  const P = kit.own(`props:pot:bowl:${r}`, () => potGeo(R, H, BOWL));
  return plant(kit, `shrub:${r}:${seed}`, P.g, pot, F => {
    const q = rng(seed + 90), sy = P.soil, twig = ['#3a3f22', '#50602b', '#66783a'].map(rgb);
    const n = kit.low ? 12 : 18, big = Math.sqrt(27 / n);   // phones: fewer but larger leaves
    const leaf = (o, az, el, t, tone, k = 1) => {          // t: 0 deep inside the bush, 1 at its surface
      const c = mix(mix(rgb('#1d3f18'), rgb('#4a7527'), clamp(tone * .55 + q() * .5)), rgb('#9db145'), t ** 4 * .42);
      F.blade(o[0], o[1], o[2], az, el, { len: r * lerp(.12, .175, q()) * k * big, wid: r * lerp(.062, .088, q()) * k * big, sag: .9, seg: 3, fold: .3, prof: oval, roll: (q() - .5) * .9, cols: [mix(c, rgb('#1a2f10'), .35), c, mix(c, rgb('#bccb62'), .22)], dim: lerp(.25, 1, t), reach: .25 });
    };
    for (let k = 0; k < n; k++) {                          // stems rise and fall outwards, twigs fan out of them; leaves sit on the twigs only
      const f = (k + .5) / n, a = k * 2.39996 + q() * .5, b0 = R * .72 * Math.sqrt(f);
      const stem = F.blade(Math.cos(a) * b0, sy - .004, Math.sin(a) * b0, a, lerp(1.5, .78, f) + (q() - .5) * .2, { len: r * lerp(1.16, .95, f) * lerp(.88, 1.06, q()), wid: .0045, sag: lerp(.25, 1.15, f), seg: 7, fold: 0, prof: even, cols: twig, dim: .3 });
      for (let j = 0; j < 7; j++) {
        const t0 = lerp(.3, .93, (j + q() * .7) / 7), o = at(stem, t0), tone = q(), end = j === 6;
        const path = end ? stem : F.blade(o[0], o[1], o[2], o[3] + j * 2.4 + q(), lerp(.95, .15, q()), { len: r * lerp(.36, .2, t0) * lerp(.8, 1.2, q()), wid: .0026, sag: .5, seg: 3, fold: 0, prof: even, cols: twig, dim: .6 });
        for (let b = 0; b < 5; b++) {
          const u = end ? lerp(.84, 1, b / 4) : lerp(.3, 1, b / 4), l = at(path, u), d = clamp(Math.hypot(l[0], (l[1] - sy) * .95, l[2]) / r, 0, 1);
          leaf(l, l[3] + (b === 4 ? 0 : (b % 2 ? 1 : -1) * lerp(.6, 1.3, q())), lerp(-.15, .85, q()), ss(.35, 1, d), tone, b === 4 ? .85 : 1);
        }
      }
    }
    return soil(q, sy, 8, disc(P.rim * .99), 14);
  }, shadow && [R * 3, R * 3, { round: true, k: .7 }]);
}
