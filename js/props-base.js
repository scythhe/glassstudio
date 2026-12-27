/* GLASS STUDIO — props for the 3D scenes, shared part: small textures, materials and geometry helpers.
   Every factory in props-*.js returns a THREE.Group with its origin on the floor at the centre of its footprint
   (exceptions are noted); geometry, materials and textures are built once per engine through kit.own.
   Nothing uses transparent:true: such objects would vanish behind the transmissive glass. */
import * as THREE from 'three';
import { merge } from './materials3d.js';

export const P2 = Math.PI / 2, TAU = Math.PI * 2;
export const lerp = (a, b, k) => a + (b - a) * k;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/* seeded random (mulberry32): the same plants on every visit */
export function rng(seed) {
  let a = Math.imul(seed + 1, 2654435761) >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
export function tex(kit, c, size = 0) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = kit.aniso || 4;
  if (size) t.repeat.set(1 / size, 1 / size);
  return t;
}
/* greyscale picture from a function of (u, v), v up; values are linear light 0..1, `enc` turns them into bytes */
const srgb = v => 255 * (v < .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055);
export function field(w, h, f, enc = [srgb, srgb, srgb]) {
  return canvas(w, h, (g) => {
    const im = g.createImageData(w, h), d = im.data;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const v = clamp(f(i / (w - 1), 1 - j / (h - 1))), k = (j * w + i) * 4;
      for (let c = 0; c < 3; c++) d[k + c] = enc[c](v);
      d[k + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  });
}
const tile = (g, w, h, n, draw) => { g.fillStyle = g.createPattern(canvas(n, n, draw), 'repeat'); g.fillRect(0, 0, w, h); };
const PAINT = {
  plain: [4, 4, 0, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); }],
  leaf: [64, 128, 0, (g, w, h, r) => {                    // u across the blade: fine parallel veins and a pale midrib
    g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(${r() < .5 ? '255,255,255' : '110,120,100'},${r() * .2})`; g.fillRect(x, 0, 2, h); }
    const m = g.createLinearGradient(w * .42, 0, w * .58, 0);
    m.addColorStop(0, 'rgba(255,255,235,0)'); m.addColorStop(.5, 'rgba(255,255,235,.6)'); m.addColorStop(1, 'rgba(255,255,235,0)');
    g.fillStyle = m; g.fillRect(w * .42, 0, w * .16, h);
  }],
  earth: [128, 128, .22, (g, w, h, r) => {                // blots, wrapped round the edges
    g.fillStyle = '#b9b2a8'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const x = r() * w, y = r() * h, s = lerp(.6, 4, r() ** 2), e = s * (.5 + r() * .5), a = r() * 3;
      g.fillStyle = `rgba(${['255,248,235', '40,30,22', '90,74,58'][r() * 3 | 0]},${.55 * (.3 + r() * .7)})`;
      for (const X of [x, x + w, x - w]) for (const Y of [y, y + h, y - h]) if (X > -s && X < w + s && Y > -s && Y < h + s) { g.beginPath(); g.ellipse(X, Y, s, e, a, 0, TAU); g.fill(); }
    }
  }],
  linen: [384, 384, .33, (g, w, h, r) => {                 // plain weave: warp over weft, slightly uneven threads, a few short slubs
    tile(g, w, h, 64, (q) => { for (let y = 0; y < 64; y += 2) for (let x = 0; x < 64; x += 2) { const v = ((x + y) % 4 ? 226 : 196) + (r() - .5) * 26 | 0; q.fillStyle = `rgb(${v},${v - 1},${v - 4})`; q.fillRect(x, y, 2, 2); } });
    for (let i = 0; i < 1300; i++) { g.fillStyle = `rgba(${r() < .5 ? '255,255,255' : '130,124,116'},${.03 + r() * .09})`; const x = r() * w, y = r() * h, l = 4 + r() * 12; if (r() < .5) g.fillRect(x, y, l, 1.4); else g.fillRect(x, y, 1.4, l); }
  }],
  weave: [128, 128, .11, (g, w, h, r) => {                 // flat-woven wool: offset rows of slanted stitches
    g.fillStyle = '#6f6a62'; g.fillRect(0, 0, w, h);
    for (let j = 0; j < 32; j++) for (let i = -1; i < 17; i++) {
      const x = i * 8 + (j % 2) * 4 + 4, y = j * 4 + 2, v = 182 + r() * 60 | 0;
      g.fillStyle = `rgb(${v},${v - 3},${v - 8})`; g.beginPath(); g.ellipse(x, y, 4.3, 1.75, j % 2 ? .22 : -.22, 0, TAU); g.fill();
    }
  }],
  mesh: [32, 32, .02, (g, w, h) => { g.fillStyle = '#6e6e6e'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; for (let y = 0; y < h; y += 8) g.fillRect(0, y, w, 4); }],
  timber: [128, 256, .3, (g, w, h, r) => {                 // grain along v
    g.fillStyle = '#c4beb4'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const x = r() * w, a = 1 + r() * 2.5, f = r() * 6; g.strokeStyle = `rgba(${r() < .65 ? '70,48,30' : '255,240,215'},${.08 + r() * .22})`; g.lineWidth = .5 + r() * 1.6; g.beginPath(); for (let y = -8; y <= h + 8; y += 8) g.lineTo(x + Math.sin(y / h * TAU + f) * a, y); g.stroke(); }
  }],
};
const paint = (kit, name) => kit.own('props:tex:' + name, () => { const [w, h, size, f] = PAINT[name]; return tex(kit, canvas(w, h, (g) => f(g, w, h, rng(name.length * 7 + w))), size); });

/* lit materials: all carry map + vertexColors, so they share one shader (two with the double-sided leaves) */
const LIT = {
  leaf: ['leaf', { roughness: .4, side: THREE.DoubleSide, envMapIntensity: .6 }],
  earth: ['earth', { roughness: .95, envMapIntensity: .5 }],
  white: ['plain', { color: '#d6d0c6', roughness: .2, envMapIntensity: .8 }],
  black: ['plain', { color: '#131314', roughness: .2, envMapIntensity: .8 }],
  linen: ['linen', { roughness: .95, envMapIntensity: .6 }],
  timber: ['timber', { color: '#5c4431', roughness: .5 }],
  rug: ['weave', { roughness: 1, envMapIntensity: .5 }],
  mesh: ['mesh', { color: '#2b2c30', roughness: .8, side: THREE.DoubleSide, opacity: .78, alphaToCoverage: true }],   // see-through, yet still in the opaque pass
};
export const lit = (kit, name) => kit.own('props:' + name, () => {
  const [t, o] = LIT[name], m = new THREE.MeshStandardMaterial({ map: paint(kit, t), vertexColors: true, ...o });
  if (name === 'leaf') m.onBeforeCompile = (sh) => {        // light from behind shines through a leaf, yellower than its surface
    const key = '#include <lights_physical_pars_fragment>', lambert = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );';
    sh.fragmentShader = sh.fragmentShader.replace(key, THREE.ShaderChunk.lights_physical_pars_fragment.replace(lambert, lambert + `
      reflectedLight.directDiffuse += saturate( - dot( geometryNormal, directLight.direction ) ) * directLight.color * BRDF_Lambert( material.diffuseColor ) * vec3( .72, .82, .22 );`));
  };
  return m;
});
/* additive light. Phones and thumbnails blend in sRGB, where the same card would look far too strong,
   so there the texture holds the difference the light makes on a dim wall, colour included. */
export const direct = kit => kit.thumb || kit.low;
export function shine(kit, w, h, f, color, k) {
  const c = new THREE.Color(color).multiplyScalar(k), on = { transparent: false, blending: THREE.AdditiveBlending, depthWrite: false };
  if (!direct(kit)) return { ...on, map: tex(kit, field(w, h, f)), color: c };
  return { ...on, map: tex(kit, field(w, h, f, [c.r, c.g, c.b].map(q => v => srgb(Math.min(1, .04 + v * q)) - srgb(.04)))), toneMapped: false };
}
export const glow = (kit, name, ...a) => kit.own('props:glow:' + name, () => new THREE.MeshBasicMaterial(shine(kit, ...a)));
export const hot = (kit, name, color, k) => kit.own('props:hot:' + name, () => new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: k }));

export const own = (kit, key, make) => kit.own('props:' + key, () => { const g = make(); if (g.attributes.normal) unit(g); g.userData.keep = true; return g; });
export const put = (g, geo, mat, cast = true, receive = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; g.add(m); return m; };
export const card = (g, geo, mat, order) => { const m = put(g, geo, mat, false, false); m.renderOrder = order; return m; };

/* vertex colours: a flat colour, optionally multiplied by shade(x, y, z, normalY, index) */
export function tint(g, c = '#ffffff', shade) {
  const p = g.attributes.position, n = g.attributes.normal, k = new THREE.Color(c), a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const s = shade ? shade(p.getX(i), p.getY(i), p.getZ(i), n.getY(i), i) : 1; a[i * 3] = k.r * s; a[i * 3 + 1] = k.g * s; a[i * 3 + 2] = k.b * s; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
/* unit normals everywhere: one zero normal is a NaN pixel, and bloom spreads it over the whole frame */
function unit(g) {
  const n = g.attributes.normal, v = V3();
  for (let i = 0; i < n.count; i++) { v.fromBufferAttribute(n, i); if (v.lengthSq() < 1e-12) v.set(0, 1, 0); v.normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
/* [geometry, colour, position, rotation] parts -> one indexed geometry with vertex colours */
export function weld(parts) {
  const e = new THREE.Euler(), m = new THREE.Matrix4();
  return merge(parts.map(([g, c, at, rot]) => {
    unit(g);
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
    if (!g.attributes.color) tint(g, c);
    if (rot) g.applyMatrix4(m.makeRotationFromEuler(e.set(...rot)));
    if (at) g.translate(...at);
    return g;
  }));
}
/* area-weighted normals shared by vertices at the same place, so box seams stay invisible */
export function smooth(g) {
  const p = g.attributes.position, n = g.attributes.normal, ix = g.index.array, sum = new Map();
  const q = v => Math.round(v * 2e4) + 65536, id = Array.from({ length: p.count }, (_, i) => { const k = (q(p.getX(i)) * 131072 + q(p.getY(i))) * 131072 + q(p.getZ(i)); let v = sum.get(k); if (!v) sum.set(k, v = V3()); return v; });
  const a = V3(), b = V3(), c = V3();
  for (let i = 0; i < ix.length; i += 3) {
    a.fromBufferAttribute(p, ix[i]); b.fromBufferAttribute(p, ix[i + 1]).sub(a); c.fromBufferAttribute(p, ix[i + 2]).sub(a); b.cross(c);
    for (let k = 0; k < 3; k++) id[ix[i + k]].add(b);
  }
  id.forEach((v, i) => n.setXYZ(i, v.x, v.y, v.z));
  return unit(g);
}
/* rounded box with inner grid lines and uv in metres; bend(v) shapes it further */
export function soft(w, h, d, r, { nx = 1, ny = 1, nz = 1, c = 1, bend } = {}) {
  const lines = (L, n) => {                                // even angles round the corners, even steps in between
    const a = [], f = L / 2 - r;
    for (let i = c; i > 0; i--) a.push(-f - r * Math.tan(i / c * Math.PI / 4));
    for (let i = 0; i <= n; i++) a.push(-f + 2 * f * i / n);
    for (let i = 1; i <= c; i++) a.push(f + r * Math.tan(i / c * Math.PI / 4));
    return a;
  };
  const X = lines(w, nx), Y = lines(h, ny), Z = lines(d, nz), g = new THREE.BoxGeometry(1, 1, 1, X.length - 1, Y.length - 1, Z.length - 1);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, v = V3(), q = V3();
  const at = (A, t) => A[Math.round((t + .5) * (A.length - 1))], cl = (t, L) => clamp(t, r - L / 2, L / 2 - r);
  for (let i = 0; i < p.count; i++) {
    v.set(at(X, p.getX(i)), at(Y, p.getY(i)), at(Z, p.getZ(i)));
    uv.setXY(i, Math.abs(n.getX(i)) > .5 ? v.z : v.x, Math.abs(n.getY(i)) > .5 ? v.z : v.y);
    q.set(cl(v.x, w), cl(v.y, h), cl(v.z, d));
    v.sub(q).setLength(r).add(q);
    if (bend) bend(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return smooth(g);
}
export const bar = (w, h, d, r = .003) => soft(w, h, d, r);       // metal bar: the fine bevel catches the light
export function rod(a, b, r, n = 8, r2 = r) {
  const A = V3(...a), B = V3(...b), g = new THREE.CylinderGeometry(r2, r, A.distanceTo(B), n, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), B.clone().sub(A).normalize()));
  return g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
}
export const tube = (pts, r, seg, n = 6, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(...p)), closed), seg, r, n, closed);
/* closed piping with a ring exactly at every point (TubeGeometry spaces its rings evenly and cuts small corners);
   ref = axis roughly perpendicular to the loop */
export function piping(pts, r, n, ref) {
  const p = [], N = [], uv = [], ix = [], T = V3(), A = V3(), B = V3(), R = V3(...ref), m = pts.length; let l = 0;
  for (let i = 0; i <= m; i++) {
    const c = pts[i % m], a = pts[(i + m - 1) % m], b = pts[(i + 1) % m];
    T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); A.crossVectors(R, T).normalize(); B.crossVectors(T, A);
    for (let j = 0; j <= n; j++) { const f = j / n * TAU, x = Math.cos(f), y = Math.sin(f), q = [A.x * x + B.x * y, A.y * x + B.y * y, A.z * x + B.z * y]; N.push(...q); p.push(c[0] + q[0] * r, c[1] + q[1] * r, c[2] + q[2] * r); uv.push(l, j / n * .02); }
    if (i < m) { l += Math.hypot(b[0] - c[0], b[1] - c[1], b[2] - c[2]); for (let j = 0; j < n; j++) { const k = i * (n + 1) + j; ix.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); } }
  }
  const g = new THREE.BufferGeometry(), f = (a, k) => new THREE.Float32BufferAttribute(a, k);
  g.setAttribute('position', f(p, 3)); g.setAttribute('normal', f(N, 3)); g.setAttribute('uv', f(uv, 2)); g.setIndex(ix);
  return g;
}
export function lathe(pts, seg, turn = 1) {
  const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, uv.getX(i) * turn, p.getY(i));
  return unit(g);
}

/* contact shadow; w x d is the whole plane, it fades to nothing at the edge */
export function softShadow(kit, w, d, { round = false, k = .55 } = {}) {
  const K = Math.round(k * 20) / 20, g = new THREE.Group();
  const mat = kit.own(`props:shadow:${round}:${K}`, () => new THREE.MeshBasicMaterial({
    map: tex(kit, field(64, 64, (u, v) => {
      const x = Math.abs(u - .5) * 2, y = Math.abs(v - .5) * 2;
      return 1 - K * (round ? 1 - ss(.3, 1, Math.hypot(x, y)) : (1 - ss(.45, 1, x)) * (1 - ss(.45, 1, y)));
    })), transparent: false, blending: THREE.MultiplyBlending, depthWrite: false, toneMapped: false,
  }));
  const geo = own(kit, `shadow:${w.toFixed(3)}:${d.toFixed(3)}`, () => new THREE.PlaneGeometry(w, d).rotateX(-P2));
  card(g, geo, mat, 1).position.y = .003;
  return g;
}
