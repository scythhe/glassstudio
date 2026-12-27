/* GLASS STUDIO — props for the 3D scenes: wall light, lantern, string of bulbs. */
import * as THREE from 'three';
import { P2, TAU, lerp, clamp, ss, tex, field, direct, glow, hot, own, put, card, tint, weld, soft, bar, tube, lathe, softShadow } from './props-base.js';

/* glass without transmission: black, so it only adds its reflections to what is behind it; bulbs also shine a little */
const pane = (kit, name, k) => kit.own('props:' + name, () => new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ff9440', emissiveIntensity: k, roughness: .04, envMapIntensity: 1.3, transparent: false, blending: THREE.AdditiveBlending, depthWrite: false }));
/* matte black cube wall light; origin on the wall, faces +z. `reach` = length of the light pools */
export function sconce(kit, { w = .1, h = .1, reach = .8 } = {}) {
  const g = new THREE.Group(), z = w / 2 + .006;
  put(g, own(kit, `sconce:${w}:${h}`, () => weld([[soft(w, h, w, .003), '#fff', [0, 0, z]], [bar(w * .7, h * .7, .008), '#fff', [0, 0, .004]]])), kit.mats.black);
  put(g, own(kit, `sconceLed:${w}:${h}`, () => weld([1, -1].map(s => [new THREE.CylinderGeometry(w * .34, w * .34, .002, 24), '#fff', [0, s * (h / 2 + .0006), z]]))), kit.mats.led, false, false);
  const mat = glow(kit, 'sconce', 96, 128, (u, v) => {     // a narrow beam grazing the wall: inverse square law inside a soft cone
    const x = (u - .5) * 1.2, q = .07, r = Math.hypot(x, v, q), E = ss(.5, .95, v / r) * q / r ** 3;
    return E / (E + 9) * (1 - ss(.55, 1, v)) * (1 - ss(.35, .5, Math.abs(u - .5)));
  }, '#ffa95e', 2);
  card(g, own(kit, `sconceGlow:${h}:${reach}`, () => weld([1, -1].map(s => [new THREE.PlaneGeometry(reach * 1.2, reach).rotateZ(s < 0 ? Math.PI : 0), '#fff', [0, s * (h / 2 + reach / 2), .004]]))), mat, 2);
  return g;
}

/* black metal floor lantern with a burning pillar candle: one model, 1 m high, scaled to h */
export function lantern(kit, { h = .42 } = {}) {
  const g = new THREE.Group(), a = .23, t = .024, body = .76, y0 = .045;
  g.scale.setScalar(h);
  put(g, own(kit, 'lantern', () => weld([
    ...[[y0, y0 / 2], [t, body]].map(([d, y]) => [new THREE.BoxGeometry(a * 2 + .025, d, a * 2 + .025), '#fff', [0, y, 0]]),
    ...[0, 1, 2, 3].map(i => [new THREE.BoxGeometry(t, body - y0, t), '#fff', [(i & 1 ? 1 : -1) * (a - t / 2), (body + y0) / 2, (i & 2 ? 1 : -1) * (a - t / 2)]]),
    [new THREE.CylinderGeometry(a * .4, a * 1.45, .12, 4, 1).rotateY(P2 / 2), '#fff', [0, body + t / 2 + .06, 0]],
    [new THREE.TorusGeometry(.085, .009, 6, 20), '#fff', [0, body + .18, 0], [.25, 0, 0]],
  ])), kit.mats.black);
  // candle and flame are one mesh: the map darkens the wax towards its foot; the flame sits at the map's white end, far brighter than white
  put(g, own(kit, 'candleMesh', () => {
    const wax = lathe([[0, 0], [.097, 0], [.097, .29], [.09, .3], [.077, .288], [0, .28]], 20), flame = lathe([[0, -.035], [.011, -.024], [.0145, -.008], [.011, .012], [.005, .032], [0, .05]].map(([x, y]) => [x * 1.3, y * 1.3 + .355]), 12);
    [wax, flame].forEach((q, j) => { const p = q.attributes.position, uv = q.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, .5, j ? .99 : clamp(p.getY(i) / .3, .01, .99)); });
    return weld([[tint(wax, '#ffb164', () => 1.25), 0, [0, y0, 0]], [tint(flame, '#ffbe6e', () => 8), 0, [0, y0, 0]]]);
  }), kit.own('props:candle', () => new THREE.MeshBasicMaterial({ map: tex(kit, field(4, 64, (u, v) => .1 + .9 * v ** 3)), vertexColors: true })), false, false);
  card(g, own(kit, 'lanternGlass', () => weld([0, 1, 2, 3].map(i => [new THREE.PlaneGeometry(a * 2 - t * 2, body - y0 - t), '#fff', [Math.sin(i * P2) * (a - t / 2), (body + y0) / 2, Math.cos(i * P2) * (a - t / 2)], [0, i * P2, 0]]))), pane(kit, 'pane', 0), 2);
  const mat = glow(kit, 'lantern', 96, 96, (u, v) => {     // candle light on the floor, cut by the base plate and the four posts
    const x = (u - .5) * 3.6, y = (v - .5) * 3.6, r = Math.hypot(x, y), an = Math.abs(((Math.atan2(y, x) + TAU) % P2) - P2 / 2);
    return .54 / (1 + (r / .52) ** 2) ** 1.5 * ss(.27, .36, Math.max(Math.abs(x), Math.abs(y))) * lerp(.25, 1, ss(.02, .09, an)) * (1 - ss(1.1, 1.8, r));
  }, '#ff9d4c', 1.3);
  card(g, own(kit, 'lanternGlow', () => new THREE.PlaneGeometry(3.6, 3.6).rotateX(-P2)), mat, 2).position.y = .004 / h;
  const s = softShadow(kit, a * 4, a * 4, { k: .6 }); s.scale.y = 1 / h; g.add(s);
  return g;
}

/* festoon lights along world-space points; sag in metres per span, n bulbs per span. Add at the origin.
   `at` receives the centre of every bulb, for the halos of the scene. */
export function bulbs(kit, points, { sag = .25, n = 9, at = [] } = {}) {
  const g = new THREE.Group(), top = [], cables = [];
  points.slice(1).forEach((B, s) => {
    const A = points[s], P = t => [lerp(A[0], B[0], t), lerp(A[1], B[1], t) - sag * 4 * t * (1 - t), lerp(A[2], B[2], t)];
    for (let i = 0; i < n; i++) top.push(P((i + .5) / n));
    cables.push([tube([0, .125, .25, .375, .5, .625, .75, .875, 1].map(P), .0038, 24, 4)]);
  });
  const each = (key, pts, seg, mat, more = []) => put(g, own(kit, `bulbs:${key}:${points}:${n}`, () => { const q = lathe(pts, seg); return weld([...more, ...top.map(p => [q.clone(), 0, p])]); }), mat, false, false);
  each('socket', [[0, -.052], [.0135, -.052], [.0135, -.018], [.0065, .005]], 8, kit.mats.black, cables);
  each('wire', [[0, -.096], [.0072, -.082], [0, -.062]], 6, hot(kit, 'filament', '#ffb767', 9));
  each('glass', [[0, -.114], [.0225, -.106], [.03, -.084], [.021, -.061], [.0125, -.05]], 12, pane(kit, 'bulb', direct(kit) ? .25 : .5)).renderOrder = 2;
  at.push(...top.map(([x, y, z]) => [x, y - .08, z]));
  return g;
}
