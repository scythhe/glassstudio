/* GLASS STUDIO — staircase around the glass railing (metres, y up). The flight climbs towards +x along the wall
   z = 0; its open side is the plane z = Dz. stairRoom() builds what never changes, stairSpan() what follows the length:
   it runs on every step of the length slider, so nothing is drawn or cached per length. The light of the LED spots is
   baked into light maps on uv1, ambient occlusion into the vertex colours: right on phones and behind glass alike. */
import * as THREE from 'three';
import { rng, merge, boxAt } from './materials3d.js';
import { clamp, lerp, ss, tex, field } from './props-base.js';
import { dracaena } from './props-green.js';
import { sconce } from './props-lamps.js';

export const STAIR = { x0: 0.6, Dz: 1.1, rise: 0.175, soffit: 0.5, landing: 1.5 };

const X0 = -1.2, X1 = 9.9, Z1 = 9.3, TOP = 8;                // room shell: a tall stairwell
const WIN = { x: 0.14, w: 1.2, h: 2.6 };                     // window, measured from the top of the flight
const TT = 0.034, OV = 0.024, CH = 0.007, EDGE = 2.7;        // tread slab: thickness, overhang, bevel and its brightness
const BOARD = 0.1, BT = 0.014, SK = 0.09;                    // wall string: height above the nose line, thickness; skirting height
const LED_Y = 0.1;                                           // spots sit this far above their tread

/* ---------------- textures ---------------- */
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
/* nx by ny slabs of dark stone with clouds and pale hairline veins that kink, fade out and branch */
const stoneTex = (kit, name, { nx, ny, size, base, tone, tones, cloud: [cn, r0, r1, ca], vein: [vn, step, color, va], joint }) => kit.own('stair:tex:' + name, () => {
  const w = kit.thumb || kit.low ? 512 : 768, [c, g] = canvas(w, w), r = rng(23), cw = w / nx, ch = w / ny;
  const run = (x, y, an, m, k, wd) => {
    for (let j = 0; j < m; j++) {
      const f = k * Math.sin((j + 0.7) / m * 3.1) * (0.5 + r() * 0.5), l = cw * step * (0.4 + r()); an += (r() - 0.5) * (r() < 0.24 ? 2.2 : 0.3);
      const nx = x + Math.cos(an) * l, ny = y + Math.sin(an) * l;
      for (const [a, b] of [[0.25, 4], [1, 0.5 + r() * 0.7]]) { g.strokeStyle = `rgba(${color},${f * a})`; g.lineWidth = wd * b; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); }
      x = nx; y = ny;
      if (r() < 0.16 && m > 4) run(x, y, an + (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.6), m >> 1, k * 0.7, wd * 0.8);
    }
  };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const t = (r() - 0.5) * tone;
    g.save(); g.beginPath(); g.rect(i * cw, j * ch, cw, ch); g.clip(); g.translate(i * cw, j * ch);
    g.fillStyle = `rgb(${base.map(v => v + t)})`; g.fillRect(0, 0, cw, ch);
    for (let q = 0; q < cn; q++) {
      const x = r() * cw, y = r() * ch, R = cw * lerp(r0, r1, r()), k = tones[r() * 2 | 0], s = g.createRadialGradient(x, y, 0, x, y, R);
      s.addColorStop(0, `rgba(${k},${ca * (0.4 + r() * 0.6)})`); s.addColorStop(1, `rgba(${k},0)`); g.fillStyle = s; g.fillRect(0, 0, cw, ch);
    }
    for (let q = 0; q < vn; q++) run(r() * cw, r() * ch, r() * 6.28, 7 + r() * 9 | 0, va * (0.3 + r() * 0.7), w / 520);
    g.restore();
  }
  // grain against banding; pale joints with a dark hairline beside them
  g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.2;
  g.fillStyle = g.createPattern(field(256, 256, r, Array(3).fill(v => 53 + v * 150)), 'repeat'); g.fillRect(0, 0, w, w);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  const j = w / 400;
  for (const [o, col] of [[j * 0.8, 'rgba(26,26,26,.75)'], [0, joint]]) {
    g.fillStyle = col;
    for (let i = 0; i <= nx; i++) g.fillRect(i * cw - j / 2 + o, 0, j, w);
    for (let i = 0; i <= ny; i++) g.fillRect(0, i * ch - j / 2 + o, w, j);
  }
  return tex(kit, c, size);
});
const TILE = { nx: 4, ny: 8, size: 1.11, base: [73, 73, 73], tone: 14, tones: ['104,103,101', '47,47,48'], cloud: [7, 0.15, 0.45, 0.3], vein: [3, 0.07, '204,200,192', 0.5], joint: 'rgba(178,175,169,.6)' };
const FLOOR = { nx: 3, ny: 3, size: 2.4, base: [65, 65, 65], tone: 5, tones: ['88,86,82', '46,46,46'], cloud: [26, 0.06, 0.26, 0.16], vein: [4, 0.045, '176,172,162', 0.13], joint: 'rgba(112,109,103,.6)' };

/* the shared plaster as a faint shade over pale paint: calm walls that still show the trowel */
const plasterTex = kit => kit.own('stair:tex:plaster', () => {
  const w = 512, [c, g] = canvas(w, w);
  g.fillStyle = '#f8f6f2'; g.fillRect(0, 0, w, w); g.globalAlpha = 0.26; g.drawImage(kit.mats.plaster.map.image, 0, 0, w, w);
  return tex(kit, c, 2.6);
});
/* evening outside the window, dark trees along the horizon */
const duskTex = kit => kit.own('stair:tex:dusk', () => {
  const h = 256, [c, g] = canvas(4, h), q = g.createLinearGradient(0, 0, 0, h);
  [[0, '#152f47'], [0.35, '#27526f'], [0.66, '#447f9e'], [0.86, '#80b0c2'], [0.9, '#6d9fb3'], [0.96, '#2b5266'], [1, '#15303e']].forEach(s => q.addColorStop(...s));
  g.fillStyle = q; g.fillRect(0, 0, 4, h);
  const t = tex(kit, c); t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
});

/* ---------------- baked LED light ----------------
   Light maps multiply the stone or plaster, which an additive card cannot do. The core of a pool is paler than its rim. */
const lightTex = (kit, name, w, h, G, B, f) => kit.own('stair:light:' + name, () => {
  const t = tex(kit, field(w, h, f, [1, G, B].map(c => v => 255 * Math.sqrt(v * lerp(c, 1, 0.25 * v)))));
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.channel = 1;
  return t;
});
/* wall: five cells of one step each. Cell 1 is the first step, 3 the last, 2 repeats in between, 0 and 4 let the light
   run out. v is the height over the nose line, so round pools are drawn sheared. */
const LM = { d0: -0.3, d1: 0.75 }, DARK = () => [0, 1];                // black corner of both maps
const wallLight = kit => lightTex(kit, 'wall', 160, 128, 0.66, 0.38, (u, v) => {
  const x = u * 5, d = lerp(LM.d0, LM.d1, v), k = STAIR.rise / 0.28; let e = 0;
  for (let j = 1; j <= 3; j++) {
    const s = x - j - 0.5; if (Math.abs(s) >= 1.5) continue;
    const dx = s * 0.28, dy = k * dx + d - (LED_Y - STAIR.rise / 2), q = dx * dx + dy * dy * (dy > 0 ? 0.75 : 1);
    e += (1 - (s / 1.5) ** 2) ** 2 * (0.66 / (1 + q / 0.0024) ** 1.25 + 0.1 / (1 + q / 0.026) ** 1.5);
  }
  return e * (1 - ss(0.42, LM.d1, d));
});
/* tread or riser: u across the step (0.5 under the spot), v from the wall to the open side */
const treadLight = kit => lightTex(kit, 'tread', 48, 128, 0.7, 0.46, (u, v) => {
  const x = (u - 0.5) * 0.28, z = v * STAIR.Dz, q = x * x + 0.0085 + z * z;
  return (0.021 * (z + 0.03) / q ** 1.38 + 0.03 / (1 + (z / 0.4) ** 2) ** 2) * (1 - ss(0.75, 1, v));
});

const MAT = {
  plaster: kit => ({ map: plasterTex(kit), color: '#a3a29d', roughness: 0.86, envMapIntensity: 0.5, lightMap: wallLight(kit), lightMapIntensity: 46 }),
  paint: kit => ({ map: plasterTex(kit), color: '#cdcdcd', roughness: 0.6, envMapIntensity: 0.6 }),
  // both sides cast: the soffit alone is closer to the wall than the shadow bias and would leak light
  tile: kit => ({ map: stoneTex(kit, 'tile', TILE), roughness: 0.3, envMapIntensity: 0.8, lightMap: treadLight(kit), lightMapIntensity: 46, shadowSide: THREE.DoubleSide }),
  // the colour map doubles as roughness map: its linear green is near 0.055
  floor: kit => { const map = stoneTex(kit, 'floor', FLOOR); return { map, roughnessMap: map, roughness: 6.8, envMapIntensity: 0.55 }; },
};
const mat = (kit, name) => kit.own('stair:' + name, () => new THREE.MeshStandardMaterial({ vertexColors: true, ...MAT[name](kit) }));
const WOOD = [0.17, 0.22, 0.31], SKIRT = 0.115;             // tints on the paint: door leaf in the evening light, dark skirting
const blue = (v, b) => [v - 0.42 * v * b, v - 0.12 * v * b, v + 0.16 * v * b];         // v = brightness, b = how much of it comes from the window

/* ---------------- geometry: patches collected per material ---------------- */
class Bag {
  p = []; n = []; t = []; l = []; c = []; i = [];
  /* grid over the lines U and V: at(u, v) = point, k = brightness or colour (or a function), l = light map uv,
     uv in metres (default: flat projection). The normal decides the winding */
  patch(U, V, n, at, k = 1, l = DARK, uv) {
    const o = this.p.length / 3, m = U.length, ax = Math.abs(n[1]) > 0.75 ? [0, 2] : Math.abs(n[0]) > 0.75 ? [2, 1] : [0, 1];
    for (const v of V) for (const u of U) {
      const p = at(u, v), s = k.call ? k(u, v) : k, w = l(u, v), t = uv ? uv(u, v) : [p[ax[0]], p[ax[1]]];
      this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.t.push(t[0], t[1]); this.l.push(w[0], w[1]);
      if (s.length) this.c.push(s[0], s[1], s[2]); else this.c.push(s, s, s);
    }
    const P = this.p.slice(o * 3), d = (a, b) => (P[3 + a] - P[a]) * (P[m * 3 + b] - P[b]) - (P[3 + b] - P[b]) * (P[m * 3 + a] - P[a]);
    const ccw = d(1, 2) * n[0] + d(2, 0) * n[1] + d(0, 1) * n[2] > 0;
    for (let j = 0; j < V.length - 1; j++) for (let i = 0; i < m - 1; i++) {
      const q = o + j * m + i, d = q + m + 1, b = ccw ? 1 : m;
      this.i.push(q, q + b, d, q, d, d - b);
    }
    return this;
  }
  /* axis-aligned, s = side it faces */
  x(at, Z, Y, k, s = 1) { return this.patch(Z, Y, [s, 0, 0], (z, y) => [at, y, z], k); }
  y(at, X, Z, k, s = 1) { return this.patch(X, Z, [0, s, 0], (x, z) => [x, at, z], k); }
  z(at, X, Y, k, s = 1) { return this.patch(X, Y, [0, 0, s], (x, y) => [x, y, at], k); }
  geo() {
    const g = new THREE.BufferGeometry();
    [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.t, 2], ['uv1', this.l, 2], ['color', this.c, 3]].forEach(([k, a, s]) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)));
    g.setIndex(this.i); return g;
  }
}
/* ambient occlusion: `lo` in the corner, 1 from distance r on */
const ao = (lo, r, d) => lerp(lo, 1, ss(0, r, d));

/* ---------------- the room ---------------- */
const PLANTS = [{ h: 1.45, seed: 4, pot: 'white' }, { h: 1.15, seed: 7, pot: 'black' }, { h: 1.7, seed: 2, pot: 'white' }];
const LAMP = { w: 0.1, h: 0.12 };
export function* stairPrep(kit) {
  for (const f of [() => kit.mats.plaster, () => mat(kit, 'tile'), () => mat(kit, 'floor'), () => mat(kit, 'plaster'), ...PLANTS.map(o => () => dracaena(kit, o)), () => sconce(kit, LAMP)]) { f(); yield; }
}
export function stairRoom(kit) {
  const S = kit.own('stair:state', () => ({})), L = kit.lights, wall = new Bag(), paint = new Bag();
  // side wall and end wall; the wall behind the flight belongs to the span
  const side = f => (z, y) => f * ao(0.62, 0.6, z) * ao(0.6, 0.7, y) * (1 - 0.72 * ss(2, 7, y)), Z = [0, 0.5, 1.5, 3, 5, Z1], Y = [0, 0.25, 1.4, 3, 5.5, TOP];
  wall.x(X0, Z, Y, side(1.7)).x(X1, Z, Y, side(0.8), -1).z(Z1, [X0, X1], [0, TOP], 0.5, -1);        // the main light passes behind the side wall
  wall.x(X0 + BT, [BT, Z1], [0, SK - 0.005, SK], (z, y) => y === SK ? 1.6 : 0.7).y(SK, [X0, X0 + BT], [BT, Z1], 1.4);
  kit.add(wall.geo(), mat(kit, 'plaster'), false);
  paint.y(TOP, [X0, X1], [-0.2, Z1], 0.03, -1).x(X1 - 0.013, [STAIR.Dz, Z1], [0, SK], SKIRT, -1);
  kit.add(paint.geo(), mat(kit, 'paint'), false);

  // window, door and plant travel with the landing: origin at the top of the flight
  const top = S.top = new THREE.Group(), put = (geo, m) => top.add(kit.add(geo, m, false)); kit.g.add(top);
  const { x, w, h } = WIN, e = x + w, f = 0.05, zf = -0.16, zs = zf - 0.5, m = x + w * 0.36, dx = STAIR.landing, z0 = 0.16, z1 = 0.94, dh = 2.06, RV = blue(0.8, 0.8);
  put(merge([
    [x, x + f, 0, h], [e - f, e, 0, h], [x + f, e - f, 0, f], [x + f, e - f, h - f, h], [m - 0.02, m + 0.02, f, h - f],
    ...[[z0 - 0.03, z0, 0, dh + 0.03], [z1, z1 + 0.03, 0, dh + 0.03], [z0, z1, dh, dh + 0.03], [z0 + 0.05, z0 + 0.068, 0.92, 1.24]].map(([a, b, c, d]) => [dx - 0.016, dx, c, d, a, b]),
  ].map(b => boxAt(...b.concat(b[4] ? [] : [zf, zf + 0.06])))), kit.mats.black);
  put(new Bag().x(x, [zf, 0], [0, h], RV).x(e, [zf, 0], [0, h], RV, -1).y(h, [x, e], [zf, 0], RV, -1).y(0.001, [x, e], [zf, 0], RV).geo(), mat(kit, 'plaster'));
  put(new Bag().patch([-3, 4.2], [0, 1], [0, 0, 1], (u, v) => [u, v * 3.5 - 0.3, zs], 1, DARK, (u, v) => [u, v]).geo(), kit.own('stair:dusk', () => new THREE.MeshBasicMaterial({ map: duskTex(kit), color: '#b9cbd6' })));
  // flush door; the plaster map pulled long makes its grain
  put(new Bag().patch([z0, z1], [0, dh], [-1, 0, 0], (z, y) => [dx - 0.006, y, z], (z, y) => WOOD.map(c => c * (0.55 + (y > 0) * 0.25 + (z > z0) * 0.2)), DARK, (z, y) => [z * 5, y * 0.12]).geo(), mat(kit, 'paint'));

  const [plant, low, corner] = PLANTS.map(o => dracaena(kit, o));
  plant.position.set(0.86, 0, 0.36); top.add(plant); S.low = low; corner.position.set(-0.72, 0, 0.5); kit.g.add(low, corner);
  corner.traverse(o => { o.castShadow = false; });           // it stands out of view
  const lamp = sconce(kit, { ...LAMP, reach: 1.1 }); lamp.position.set(X0, 1.95, 1.9); lamp.rotation.y = Math.PI / 2; kit.g.add(lamp);
  S.sconces = [0, 1].map(() => sconce(kit, LAMP)); kit.g.add(...S.sconces);

  // a warm spot from above, blue evening from the window
  kit.scene.background = new THREE.Color('#0c0b0b'); kit.scene.environmentIntensity = 0.32;
  L.hemi.color.set('#dfe4ea'); L.hemi.groundColor.set('#2a2521'); L.hemi.intensity = 0.42;
  L.key.color.set('#fff0e2'); Object.assign(L.key, { angle: 0.52, penumbra: 1, distance: 0 });
  L.fill.color.set('#6fb2e2'); Object.assign(L.fill, { intensity: 11, angle: 0.8, penumbra: 1, distance: 0 });
  L.sconces.forEach(l => { l.color.set('#ffb775'); l.distance = 5; l.intensity = 0.7; });
  [L.niche, L.pend].forEach(l => l.color.set('#ffb671'));
}

/* ---------------- the flight and everything that follows its length ---------------- */
export function stairSpan(kit, { L, n, run, rise, x0, Dz }) {
  const S = kit.own('stair:state', () => ({})), P = kit.lights;
  const k = rise / run, ca = 1 / Math.hypot(1, k), sa = k * ca, xe = x0 + L, x1 = xe + STAIR.landing, top = n * rise, under = top + rise - STAIR.soffit;
  const nose = x => rise + (x - x0) * k, soff = x => clamp(nose(x) - STAIR.soffit, 0, under), xc = x0 + (STAIR.soffit - rise) / k;      // underside; where it leaves the floor
  const tile = new Bag(), paint = new Bag(), wall = new Bag(), floor = new Bag(), spots = [], r = rng(91);

  /* treads and risers */
  for (let i = 0; i < n; i++) {
    const a = x0 + i * run, b = a + run, y = (i + 1) * rise, yb = y - rise, f = a - OV, lip = y - TT, last = i === n - 1;   // the last tread is the landing itself
    const u0 = (r() * 4 | 0) * 0.275, v0 = (r() * 4 | 0) * 0.28, l = u => last ? DARK : (v, z) => [u ?? (v - a) / run, z / Dz], rim = (u, v) => [u0 + u, v0 + 0.02 + v * 0.8];
    tile.patch([f + CH, a + run * 0.6, b - 0.045, b], [0, 0.09, Dz - CH], [0, 1, 0], (x, z) => [x, y, z], (x, z) => (last ? 1 : ao(0.45, 0.075, b - x)) * ao(0.72, 0.09, z), l(), (x, z) => [u0 + z, v0 + (x - a) / run * 0.28]);
    // bevels along the front and the open side catch the light; then the lip and its underside
    tile.patch([0, CH], [0, Dz], [-0.7, 0.7, 0], (c, z) => [f + c, y - CH + c, Math.min(z, Dz - c)], EDGE, l(0), (c, z) => rim(z, c));
    tile.patch([0, CH], [f, b], [0, 0.7, 0.7], (c, x) => [Math.max(x, f + c), y - CH + c, Dz - c], EDGE, DARK, (c, x) => rim(x - f, c));
    tile.patch([lip, y - CH], [0, Dz], [-1, 0, 0], (v, z) => [f, v, z], 0.95, l(0.15), (v, z) => rim(z, v - lip));
    tile.patch([lip, y - CH], [f, b], [0, 0, 1], (v, x) => [x, v, Dz], 1, DARK, (v, x) => rim(x - f, v - lip));
    tile.y(lip, [f, a], [0, Dz], 0.3, -1);
    // riser: shadow under the lip and in the corner with the tread below
    tile.patch([yb, yb + 0.03, lip - 0.045, lip], [0, 0.09, Dz], [-1, 0, 0], (v, z) => [a, v, z], (v, z) => ao(0.3, 0.045, lip - v) * ao(0.55, 0.03, v - yb) * (0.6 + 0.25 * ss(0, 0.09, z)),
      (v, z) => [0.5 + (v - yb - LED_Y) / run, z / Dz], (v, z) => [u0 + z, v0 + 0.14 + (v - yb) / (rise - TT) * 0.14]);
    // painted flank down to the slanted soffit
    paint.patch(a < xc && b > xc ? [a, xc, b] : [a, b], [0, 0.5, 1], [0, 0, 1], (x, h) => [x, lerp(soff(x), lip, h), Dz], (x, h) => h === 0.5 ? 1 : 0.91);
    if (!last) spots.push([a + run / 2, y + LED_Y, BT]);
  }

  /* landing: tiles, fascia, underside; soffit of the flight */
  tile.patch([xe, xe + 0.6, x1 - 0.12, x1], [0, 0.12, Dz - CH], [0, 1, 0], (x, z) => [x, top, z], (x, z) => blue(ao(0.6, 0.12, x1 - x) * ao(0.7, 0.12, z) * (z < 1 ? 1.5 : 1.15), x > xe ? 0.95 - z * 0.2 : 0.3), DARK, (x, z) => [z, (x - xe) * 0.467]);
  tile.patch([0, CH], [xe, x1], [0, 0.7, 0.7], (c, x) => [x, top - CH + c, Dz - c], EDGE).patch([top - TT, top - CH], [xe, x1], [0, 0, 1], (v, x) => [x, v, Dz], 1, DARK, (v, x) => [x - xe, 0.05 + v - top]);
  paint.z(Dz, [xe, x1], [under, top - TT], (x, y) => y > under ? 1 : 0.9).y(under, [xe, x1], [0, Dz], (x, z) => z ? 0.75 : 0.32, -1);
  paint.patch([xc, lerp(xc, xe, 0.3), xe], [0, 0.3, Dz], [sa, -ca, 0], (x, z) => [x, soff(x), z], (x, z) => (0.25 + 0.55 * ss(xc, xc + 1.2, x)) * ao(0.55, 0.3, z));

  /* wall behind the flight in columns that follow the slope; the window leaves a gap. In front of it the
     string, a slim board that carries the spots: its top edge catches their light, it levels out at both ends */
  const w0 = xe + WIN.x, base = x => clamp(nose(x) - rise, 0, top), cool = (x, v) => blue(v, ss(xe - 1.5, w0, x));
  const xa = x0 - (rise + BOARD - SK) / k, xb = xa + L, edge = x => clamp(nose(x) + BOARD, SK, top + SK);
  const cols = [X0, -0.5, xa, xb, w0, w0 + WIN.w, x1]; for (let i = -1; i <= n; i++) cols.push(x0 + i * run);
  cols.sort((p, q) => p - q).forEach((p, j) => {
    const q = cols[j + 1], m = (p + q) / 2, i = Math.floor((m - x0) / run); if (!(q - p > 1e-4)) return;
    const c = i < 0 ? 0 : i >= n - 1 ? 4 : i === 0 ? 1 : i === n - 2 ? 3 : 2;             // which of the five cells of the light map
    const l = Y => i < -1 || i >= n ? DARK : (x, v) => [(c + (x - x0) / run - i) / 5, (Y(x, v) - nose(x) - LM.d0) / (LM.d1 - LM.d0)];
    const Y = (x, h) => h > 5 ? TOP : base(x) + h, B = (x, v) => v ? edge(x) - 0.007 : x <= x0 ? 0 : base(x) - 0.02;
    wall.patch([p, q], p === w0 ? [WIN.h, 2.9, 9] : [0, 0.12, 0.45, 0.9, 1.7, 2.9, 9], [0, 0, 1], (x, h) => [x, Y(x, h), 0],
      (x, h) => cool(x, ao(0.62, 0.45, h) * (1 - 0.82 * ss(1.1, 4.4, h)) * (x < -0.5 ? 0.75 : 1)), l(Y));
    if (m > w0) return;
    wall.patch([p, q], [0, 1], [0, 0, 1], (x, v) => [x, B(x, v), BT], (x, v) => cool(x, v ? 0.88 : 0.6), l(B));
    wall.patch([p, q], [0, 1], m > xa && m < xb ? [-sa * 0.8, ca * 0.8, 0.6] : [0, 0.8, 0.6], (x, v) => [x, edge(x) - 0.007 * v, v * BT], x => cool(x, 1.9), l(edge));
  });
  // below the flight
  wall.patch([...[0, 0.25, 0.5, 0.75, 1].map(f => lerp(xc, xe, f)), x1], [0, 0.16, 0.5, 1], [0, 0, 1], (x, v) => [x, v * (soff(x) + 0.03), 0],
    (x, v) => (0.16 + 0.34 * ss(0.05, 1.6, soff(x) * (1 - v))) * ao(0.55, 0.22, v * soff(x)) + 0.02);
  // the building core closes the landing: its side carries the door, its front is flush with the flight
  wall.x(x1, [0, 0.25, Dz], [0, Math.min(0.2, under * 0.4), under * 0.6, under + 0.03], (z, y) => { const v = (0.4 + 0.4 * ss(0, 0.25, z)) * ao(0.6, 0.2, y) * ao(0.35, 1.2, under - y); return [v, v * 0.95, v * 0.86]; }, -1);
  wall.x(x1, [0, 0.25, Dz], [top, top + 0.25, top + 1.6, top + 3.2, TOP], (z, y) => blue(ao(0.6, 0.25, z) * ao(0.65, 0.25, y - top) * (1 - 0.75 * ss(1.6, 5.2, y - top)), 0.8), -1);
  wall.z(Dz, [x1, x1 + 1, X1], [0, 0.25, 1.5, 3.4, 5.5, TOP], (x, y) => ao(0.62, 0.25, y) * (1 - 0.78 * ss(2.2, 7, y)));

  /* floor, darker in the corners and below the flight */
  const fx = [X0, X0 + 0.4, x0 - 0.35, x0, xc, xc + 0.5, xe, x1 - 0.3, x1, x1 + 0.5, X1].sort((a, b) => a - b);
  floor.y(0, fx, [0, 0.3, 0.75, Dz, Dz + 0.09, Dz + 0.35, Dz + 0.9, 3.4, 6, Z1], (x, z) => {
    const inn = ss(x0 + 0.1, xc + 0.5, x) * (1 - ss(x1 - 0.02, x1, x)), deep = 1 - ss(Dz - 0.5, Dz + 0.45, z);
    return (1 - 0.72 * inn * deep) * ao(0.6, 0.4, x - X0) * (x > x1 - 0.01 ? ao(0.6, 0.5, z - Dz) : ao(0.7, 0.4, z)) * (x > x0 - 0.05 && x < xc + 0.1 ? ao(0.3, 0.41, z - Dz + 0.06) : 1);
  });

  /* skirting below the flight and along the core */
  [[x0 + (STAIR.soffit - rise + SK) / k, x1, 0], [x1, X1, Dz]].forEach(([a, b, z]) => paint.z(z + 0.013, [a, b], [0, SK], SKIRT).y(SK, [a, b], [z, z + 0.013], SKIRT * 1.8));
  if (under > 0.3) paint.x(x1 - 0.013, [0, Dz], [0, SK], SKIRT, -1);

  /* floor spots under the flight: one or two, depending on the room there */
  [P.niche, P.pend].forEach((l, i) => {
    l.intensity = i && L <= 2.4 ? 0 : 0.55; if (!l.intensity) return;
    l.distance = Math.min(2.8, top - 0.2);                   // nothing else stops it from shining through the landing
    l.position.set(lerp(xc, x1, i ? 0.42 : L > 2.4 ? 0.8 : 0.72), 0.19, 0.12); spots.push([l.position.x, 0.19, 0]);
  });

  // recessed spots: a glowing lens inside a slim painted ring
  const led = new Bag(), turn = Array.from({ length: 19 }, (_, i) => i / 9 * Math.PI);
  spots.forEach(([x, y, z]) => {
    const at = (a, d) => [x + Math.cos(a) * d, y + Math.sin(a) * d, z + (d === 0.028 ? 0.005 : 0.0015)];
    led.patch(turn, [0.023, 0], [0, 0, 1], at); paint.patch(turn, [0.022, 0.028, 0.033], [0, 0, 1], at);
  });
  kit.add(led.geo(), kit.mats.led, false, false);
  Object.entries({ tile, paint, wall, floor }).forEach(([name, b]) => kit.add(b.geo(), mat(kit, name === 'wall' ? 'plaster' : name), name === 'tile' || name === 'paint'));
  /* what stands on the landing or hangs along the slope, and the lights that go with it */
  S.top.position.set(xe, top, 0);
  S.low.visible = under > 1.3; S.low.position.set(x1 - 0.5, 0, 0.5);
  const at = f => [x0 + L * f, nose(x0 + L * f) + 1.55, 0];
  (L > 3 ? [at(0.3), at(0.72)] : [at(0.42), [x1 + 1.05, 1.95, Dz]]).forEach(([x, y, z], i) => {      // a short flight has room for one
    S.sconces[i].position.set(x, y, z); P.sconces[i].position.set(x, y + 0.55, z + 0.5);
  });
  // main light: beyond the foot of the flight, so its glare on a polished handrail falls below the end of the rail in the
  // opening view and the shadow of the railing stays behind the steps
  const ky = top + 2.5, aim = P.key.target.position.set(x0 + L * 0.54, nose(x0 + L * 0.54), 0.5);
  P.key.position.set(x0 - 0.5 - (ky - 1.25) * sa / ca, ky, 4); P.key.intensity = 1.5 * P.key.position.distanceToSquared(aim);
  P.fill.position.set(xe + 1.1, top + 2.3, 2.1); P.fill.target.position.set(xe - 1.4, top - 0.4, 0.2);
}

/* ---------------- camera: up the flight from its foot, like the brand photo ---------------- */
export function stairViews(L, H, aspect = 1.6) {
  const { x0, Dz, rise } = STAIR, top = Math.max(3, Math.round(L / 0.28)) * rise, xe = x0 + L;
  const az = -0.46, pol = 1.42, ty = Math.tan((aspect < 1.25 ? 25 : 20) * Math.PI / 180), tx = ty * aspect;
  // fit the corners of flight and railing into the frame
  const pts = [[x0 - 0.1, 0, Dz + 0.1], [x0, rise + H + 0.12, Dz], [xe, top + rise + H + 0.12, Dz], [xe + 0.75, top + 0.6, 0.6], [x0 + 1, 0, Dz + 0.1]].map(p => new THREE.Vector3(...p));
  const back = new THREE.Vector3().setFromSphericalCoords(1, pol, az), right = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az)), up = back.clone().cross(right);
  const t = new THREE.Vector3(x0 + L / 2, top / 2 + 0.6, Dz), v = new THREE.Vector3(); let d = 5;
  for (let i = 0; i < 12; i++) {
    const X = [], Y = [];
    pts.forEach(p => { v.subVectors(p, t); const w = d - v.dot(back); X.push(v.dot(right) / w / tx); Y.push(v.dot(up) / w / ty); });
    const l = Math.min(...X), r = Math.max(...X), b = Math.min(...Y), u = Math.max(...Y);
    t.addScaledVector(right, (l + r) / 2 * d * tx).addScaledVector(up, (b + u) / 2 * d * ty);
    d *= Math.max(r - l, u - b) / 2 / 0.86;
  }
  return { all: { tgt: t.toArray().map(q => +q.toFixed(3)), az, pol, dist: +clamp(d, 2.4, 9).toFixed(3) } };
}
