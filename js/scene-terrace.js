/* GLASS STUDIO: the terrace around the glass railing, at blue hour, with the city 20 m below.
   Metres, y up, railing along x at z = 0, house at z = -4.6, outside is +z. */
import * as THREE from 'three';
import { rng, merge, glowMat, shadowMat } from './materials3d.js';
import { P2, lerp, clamp, ss, tex, field, direct, lit, tint } from './props-base.js';
import { dracaena, grassBox } from './props-green.js';
import { sconce, lantern, bulbs } from './props-lamps.js';
import { rug, sofa, armchair, coffeeTable } from './props-lounge.js';

const TERRACE = { D: 4.6, slab: 0.36 };
const G = -20, FZ = -TERRACE.D;

const SKY = /* glsl */`
  varying vec3 vW; varying vec2 vK;
  const vec2 SUN = vec2(-.30, .954);
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031 + .71); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
  }
  float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; } return s; }
  float toSun(vec2 xz) { float a = dot(normalize(xz + 1e-6), SUN) * .5 + .5; return a * a; }
  vec3 skyCol(vec3 d) {
    float e = max(d.y, 0.), a = toSun(d.xz);
    return vec3(.020, .017, .016)
      + mix(vec3(.062, .112, .300), vec3(.076, .196, .540), a) * exp(-e * 2.6)
      + mix(vec3(.050, .010, .010), vec3(.235, .040, -.110), a) * exp(-e * 7.5)
      + mix(vec3(.020, .010, .0), vec3(.800, .350, -.130), a * a) * exp(-e * 15.);
  }
  vec3 haze(vec3 col) {   // cool above, street light trapped below
    vec3 v = vW - cameraPosition; float r = length(v);
    return mix(col, mix(vec3(.200, .138, .128), skyCol(vec3(v.x, r * .14, v.z) / r) * .56, smoothstep(-22., -5., vW.y)), 1. - exp(-pow(r / 128., 1.35)));
  }
  void show(vec3 c) {   // dithered: long dark gradients band in 8 bits
    gl_FragColor = vec4(max(c + (hash(gl_FragCoord.xy + .5) - .5) * .020 * pow(max(c, .0004), vec3(.55)), 0.), 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
const WORLD = /* glsl */`
  varying vec3 vW; varying vec2 vK;
  void main() { vW = position; vK = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const shader = (kit, key, fragment, o) => kit.own('terrace:' + key, () => new THREE.ShaderMaterial({ vertexShader: WORLD, fragmentShader: SKY + fragment, ...o }));

const skyMat = kit => shader(kit, 'sky', /* glsl */`
  void main() {
    vec3 d = normalize(vW), c = skyCol(d);
    float e = max(d.y, 0.);   // streaks of cloud, lit from below near the sunset
    vec2 p = d.xz / (e + .13);
    p += (vec2(fbm(p * .7 + 3.), fbm(p * .7 + 11.)) - .5) * .9;
    float n = fbm(vec2(p.x * .55 - p.y * .12, p.y * 1.9 + 4.));
    float k = smoothstep(.50, .86, n + .10 * noise(p * vec2(1.4, 5.))) * smoothstep(.015, .10, e) * (1. - .75 * smoothstep(.35, .9, e));
    show(mix(c, mix(vec3(.17, .15, .25), vec3(.86, .36, .27), toSun(d.xz) * exp(-e * 4.2)), k * .62));
  }`, {
  side: THREE.BackSide, depthWrite: false,
  vertexShader: 'varying vec3 vW; void main() { vW = position; gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.)).xyww; }',
});

/* houses, roofs and trees: one instance each */
const blockMat = kit => shader(kit, 'block', /* glsl */`
  varying vec3 vL, vN, vC, vS; varying vec4 vF; varying float vSeed;
  vec3 flat3(vec3 p) { vec3 n = cross(dFdx(p), dFdy(p)); return n / max(length(n), 1e-9); }   // never NaN: bloom would smear it into a white square
  float bx(float x, float a, float b, float w) { return clamp((x - a) / w + .5, 0., 1.) * clamp((b - x) / w + .5, 0., 1.); }
  void main() {
    vec3 n = flat3(vW), c;
    float sky = .55 + .55 * n.y + .22 * dot(n.xz, SUN);
    if (vF.x < .1) {
      vec3 q = vL * 2.6 + vSeed * 31.; float leaf = noise(q.xy + q.z) * .5 + noise(q.zy * 2.7 - q.x) * .5;
      if (leaf < .95 - 1.5 * abs(dot(normalize(vN), normalize(vW - cameraPosition)))) discard;
      c = mix(vec3(.028, .034, .036), vec3(.086, .100, .078), leaf) * (.62 + .38 * normalize(vN).y) + vec3(.26, .165, .08) * exp(-(vW.y + 20.) / 1.9) * leaf;
    } else if (n.y > .3) {
      vec2 q = vS.xz * .5 - abs(vL.xz);
      c = vC * (sky + .10) * (.85 + .3 * noise(vL.xz * 1.7 + vSeed * 40.));
      if (n.y > .97) c *= mix(1.35, .82, smoothstep(.18, .34, min(q.x, q.y)));
      else c *= .92 + .13 * smoothstep(.3, .7, fract((abs(n.x) > abs(n.z) ? vL.z : vL.x) * 2.1));
    } else {
      bool fx = abs(vN.x) > .5;
      float w = fx ? vS.z : vS.x, u = fx ? vL.z : vL.x;
      vec2 cnt = max(vec2(1.), floor(vec2(w / vF.y, vS.y / vF.x)));
      vec2 q = vec2((u / w + .5) * cnt.x, vL.y / vS.y * cnt.y), id = floor(q), f = fract(q), px = max(fwidth(q), 1e-4);
      float far = smoothstep(.45, 1.1, max(px.x, px.y));
      id += vSeed * 61. + (fx ? 13. : 0.) + (vN.x + vN.z > 0. ? 7. : 0.);
      float t = hash(id + 5.7), b = hash(id + 9.1);
      vec3 lamp = mix(t > .91 ? vec3(.60, .76, 1.) : mix(vec3(1., .60, .28), vec3(1., .80, .54), t), vec3(1., .68, .39), far);
      vec2 o = (f - vec2(.5, .74)) * vec2(1.7, 1.25);
      float room = (.42 + .75 * exp(-dot(o, o) * 7.))
        * (1. - .5 * step(.5 - abs(f.x - .5), .30 + .10 * t) * step(.35, t)) * (1. - .6 * bx(f.x, .485, .515, px.x));
      c = vC * sky * (.94 + .12 * noise(vL.xy * .8 + vL.z + vSeed * 9.));
      c = mix(c, mix(vec3(.040, .046, .066), lamp * (.42 + 1.9 * b * b * b) * mix(room, .8, far), mix(step(hash(id), vF.z), vF.z, far)), mix(bx(f.x, .24, .76, px.x) * bx(f.y, .24, .80, px.y), .29, far));
      c += vec3(1., .56, .27) * vF.w * exp(-vL.y / 3.0) * (.30 + .70 * noise(vec2(u * .35 + vSeed * 9., 1.)));
    }
    show(haze(c));
  }`, { vertexShader: /* glsl */`
  attribute vec4 aP, aS, aW; attribute vec3 aC;   // [x, base, z, turn] [w, h, d, seed] [storey (0: tree), window pitch, lit share, street glow] colour
  varying vec3 vW, vL, vN, vC, vS; varying vec4 vF; varying float vSeed;
  void main() {
    float c = cos(aP.w), s = sin(aP.w); mat3 t = mat3(c, 0, -s, 0, 1, 0, s, 0, c);
    vL = position * aS.xyz; vW = t * vL + aP.xyz; vN = aW.x > 0. ? normal : t * normal; vC = aC; vS = aS.xyz; vF = aW; vSeed = aS.w;
    gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
  }` });

/* round glows that always face the camera; a negative size leaves out the bright core */
const glowDots = kit => kit.own('terrace:glow', () => new THREE.ShaderMaterial({
  blending: THREE.AdditiveBlending, depthWrite: false,
  vertexShader: /* glsl */`
    attribute vec4 aP; attribute vec3 aC;
    varying vec3 vU, vC;
    void main() {
      float s = abs(aP.w); vec4 p = modelViewMatrix * vec4(aP.xyz, 1.); p.xy += position.xy * s; p.z += s * .5;
      vU = vec3(position.xy * 2., step(0., aP.w)); vC = aC; gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: /* glsl */`
    varying vec3 vU, vC;
    void main() {
      float r = length(vU.xy), k = max(0., 1. - r);
      gl_FragColor = vec4(vC * (k * k * .55 + vU.z * smoothstep(.26, .10, r)), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}));

function instanced(base, rows) {   // rows: { P: [4], C: [3], ... } become attributes aP, aC, ...
  const g = new THREE.InstancedBufferGeometry().copy(base);
  g.instanceCount = rows.length;
  Object.keys(rows[0]).forEach(k => g.setAttribute('a' + k, new THREE.InstancedBufferAttribute(new Float32Array(rows.flatMap(r => r[k])), rows[0][k].length)));
  return g;
}
/* phones and stills add light in sRGB, where it looks stronger */
const halo = (kit, [x, y, z], size) => ({ P: [x, y, z, -size], C: direct(kit) ? [.45, .11, .03] : [1.1, .42, .1] });

function city(kit) {
  const r = rng(2), blocks = [], hips = [], glows = LANTERNS.map(([x, y, z, h]) => halo(kit, [x, y + h * .4, z], h)), trees = [], few = kit.low ? 0.6 : 1;
  const C = hex => new THREE.Color(hex).toArray().map(v => v + .04), any = list => list[r() * list.length | 0], off = k => (r() - .5) * k;
  const walls = ['#3d4253', '#43444f', '#4a464b', '#383f50', '#4c484a', '#343a4a'].map(C), tiles = ['#54403c', '#4a3f42', '#3f434f', '#5a4640'].map(C);
  const put = (x, z, w, h, d, rot, fh, cw, lit, glow, col, y = G) => blocks.push({ P: [x, y, z, rot], S: [w, h, d, r()], W: [fh, cw, lit, glow], C: col });
  const tree = (x, z, w, h) => trees.push({ P: [x, G + h * .5 + .8, z, r() * 6], S: [w, h, w, r()], W: [0, 0, 0, 0], C: [0, 0, 0] });
  const lamp = (x, y, z, size, k) => glows.push({ P: [x, y, z, size], C: [1.35 * k, .76 * k, .36 * k] });

  // blocks on a turned street grid
  const turn = 0.31, ct = Math.cos(turn), sn = Math.sin(turn);
  const each = (pitch, r0, r1, fn) => {
    const n = Math.ceil(r1 / pitch);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const a = (i + .5) * pitch, b = (j + .5) * pitch, x = a * ct + b * sn, z = b * ct - a * sn, R = Math.hypot(x, z);
      if (R > r0 && R < r1 && !(Math.abs(x) < 24 && z > -30 && z < 13)) fn(x, z, R);
    }
  };
  each(13.5, 0, 50, (x, z, R) => {
    const w = 7 + r() * 3.5, d = 6.5 + r() * 3, h = 4.6 + r() * 3.4 + (R > 36 ? r() * 4 : 0), rot = turn + (r() < .5 ? 0 : P2), col = any(walls);
    x += off(2.4); z += off(2.4);
    put(x, z, w, h, d, rot, 2.7, 1.9, .36, .32, col);
    if (r() < .66) hips.push({ P: [x, G + h, z, rot], S: [w + .9, 1.6 + r() * .8, d + .9, r()], W: [3, 3, 0, 0], C: any(tiles) });
    else for (let k = 0; k < 3; k++) put(x + off(w * .5), z + off(d * .5), .7 + r() * 1.6, .5 + r() * .9, .7 + r() * 1.4, rot, 3, 3, 0, 0, col, G + h);
    const gx = x + w * .62, gz = z - d * .72;
    if (r() < .8) { lamp(gx, G + 3.4, gz, 5 + r() * 2.5, .32); lamp(gx, G + 3.4, gz, .8, 1.4); }
    [-1, 1].forEach(k => { if (r() < .8) { const s = 3.2 + r() * 2.4; tree(x + off(5) + 6.2 * k, z + off(9), s, s * 1.1); } });
  });
  for (let i = 0; i < 26 * few; i++) { const s = 3 + r() * 2.6; tree(off(48), 5.5 + r() * 7, s, s * 1.05); }
  each(7.2, 50, 117, (x, z, R) => {
    if (r() > .92) return;
    const far = (R - 50) / 67, down = Math.exp(-Math.pow((Math.atan2(x, z) - .30) / .42, 2)) * ss(62, 92, R), tall = R > 78 && r() < .035 + down * .11;
    const h = 5.5 + r() * 6 + down * r() * 9 + (tall ? 6 + r() * 8 : 0), w = 3.6 + r() * (tall ? 1.2 : 2.7), d = 3.6 + r() * (tall ? 1 : 2.2), rot = turn + (r() < .15 ? .5 : 0), fh = lerp(1.25, .80, far), col = any(walls);
    x += off(1.4); z += off(1.4);
    put(x, z, w, h, d, rot, fh, fh, .32 + r() * .28, .34, col);
    if (r() < .5) put(x + off(w * .4), z + off(d * .4), w * .34, .5 + r() * .6, d * .34, rot, 2, 2, 0, 0, col, G + h);
    if (tall && r() < .45) glows.push({ P: [x, G + h + .8, z, .9], C: [1.9, .16, .10] });
    if (r() < .5 * few) lamp(x + w * .7, G + 2.4, z - d * .8, 3.2 + r() * 2.2, .26);
  });
  const add = (geo, m, order = 0) => { kit.add(geo, m, false, false).renderOrder = order; };
  add(instanced(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), blocks), blockMat(kit));
  add(instanced(new THREE.CylinderGeometry(.12, .707, 1, 4).rotateY(P2 / 2).translate(0, .5, 0), hips), blockMat(kit));
  add(instanced(new THREE.IcosahedronGeometry(.55, 1), trees), blockMat(kit));

  add(new THREE.CircleGeometry(185, 48).rotateX(-P2).translate(0, G, 0), shader(kit, 'ground', /* glsl */`
    void main() {
      vec2 p = mat2(${[ct, sn, -sn, ct].map(v => v.toFixed(5))}) * vW.xz, q = abs(fract(p / 13.5 + .5) - .5) * 13.5;   // 0 on the street centre lines
      float d = min(q.x, q.y), along = q.x < q.y ? p.y : p.x, road = 1. - smoothstep(2.30, 2.42, d), walk = (1. - smoothstep(3.3, 3.5, d)) - road, n = noise(p * .8) * .5 + noise(p * 3.7) * .5;
      vec3 c = mix(vec3(.034, .044, .048), vec3(.056, .070, .064), n);
      c = mix(c, vec3(.056, .057, .066) * (.85 + .3 * n), road); c = mix(c, vec3(.094, .090, .092), walk);
      c = mix(c, vec3(.20, .19, .18), road * (1. - smoothstep(.05, .09, d)) * step(.45, fract(along / 2.2)));
      vec2 l = vec2(d - 2.7, (fract(along / 6.75) - .5) * 6.75);
      show(haze(c + vec3(.50, .30, .145) * (.35 + .65 * (road + walk)) / (1. + dot(l, l) * .9)));
    }`));

  // three ridges closing the valley, strings of light along their roads
  const wave = (t, s) => .5 * Math.sin(t * 2 + s) + .3 * Math.sin(t * 5 + s * 2.3) + .14 * Math.sin(t * 11 + s * 4.1) + .06 * Math.sin(t * 27 + s * 7.7);
  const tower = -0.80, bump = (t, c, w) => Math.exp(-Math.pow(Math.atan2(Math.sin(t - c), Math.cos(t - c)) / w, 2));
  const low = t => 1 - .75 * bump(t, -.28, .30);
  const top = [t => (1.5 + 3 * wave(t, 1.3)) * low(t), t => (7 + 4 * wave(t, 4.4)) * low(t) + 9 * bump(t, tower, .30), t => (12.5 + 6 * wave(t, 8.2)) * low(t)];
  const slope = (k, t, u, o = 0) => { const R = [140, 156, 172][k] - 24 * Math.pow(1 - u, 1.4) - o; return [Math.sin(t) * R, lerp(G, top[k](t), Math.pow(u, .9)), Math.cos(t) * R]; };
  const parts = top.map((f, k) => {
    const g = new THREE.PlaneGeometry(1, 1, 150, 5), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {   // top row: the shader cuts it into tree tops
      const j = 5 - Math.floor(i / 151), v = slope(k, (i % 151) / 75 * Math.PI, Math.min(1, j / 4));
      p.setXYZ(i, v[0], v[1] + (j > 4 ? 1.6 : 0), v[2]); uv.setXY(i, k, j > 4 ? 1 : 0);
    }
    const dot = (t, u, w) => { const v = slope(k, t, u, 1.4); glows.push({ P: [v[0], v[1] + .5, v[2], .75 + r() * .6], C: (r() > .88 ? [.7, .85, 1.15] : [1.5, .92, .46]).map(c => c * w) }); };
    for (let q = 0; q < 16 * few; q++) {
      const t0 = r() * 6.28, u0 = .16 + r() * r() * .55, n = 12 + r() * 18 | 0, ph = r() * 6;
      for (let i = 0; i < n; i++) dot(t0 + i * .021, u0 + .10 * Math.sin(i * .28 + ph), .3 + r() * .5);
    }
    return g;
  });
  // the TV tower of Tbilisi
  const tx = Math.sin(tower) * 154, tz = Math.cos(tower) * 154, ty = top[1](tower) - .6;
  [[1.9, 3.4, 5.5, 0], [1.05, 1.9, 5, 5.5], [.62, 1.05, 4.5, 10.5], [1.7, 1.7, .9, 10.2], [.16, .5, 6.5, 15]].forEach(([a, b, h, y]) => {
    const g = new THREE.CylinderGeometry(a * .2, b * .2, h, 6).translate(tx, ty + y + h / 2, tz); g.attributes.uv.array.fill(0); parts.push(g);
  });
  [[21.6, 2.2, [5, .34, .2]], [15.2, 1.3, [2.6, .2, .12]], [10.9, 1.6, [1.3, .85, .45]]].forEach(([y, s, c]) => glows.push({ P: [tx * .995, ty + y, tz * .995, s], C: c }));
  add(merge(parts), shader(kit, 'hill', /* glsl */`
    void main() {
      float az = atan(vW.x, vW.z);
      if (vK.y > .25 * noise(vec2(az * 90., vK.x * 7.)) + .30 * noise(vec2(az * 310., vK.x * 3.)) + .22 * noise(vec2(az * 720., 5.))) discard;
      vec3 v = normalize(vW - cameraPosition);
      float n = fbm(vec2(az * 46. + noise(vec2(az * 20., vW.y * .2)) * 1.4, vW.y * .17)) * .7 + noise(vec2(az * 260., vW.y * 1.5)) * .3;
      vec3 c = mix(vec3(.048, .054, .074), vec3(.074, .083, .100), smoothstep(.28, .72, n));
      c = mix(c, skyCol(vec3(v.x, .11, v.z)) * .56, .34 + .17 * vK.x + .26 * smoothstep(6., -14., vW.y));
      show(c + vec3(.070, .042, .028) * smoothstep(-2., -18., vW.y));
    }`, { side: THREE.DoubleSide }));
  add(instanced(new THREE.PlaneGeometry(1, 1), glows), glowDots(kit), 2);
  add(new THREE.SphereGeometry(100, 32, 16), skyMat(kit));
}

/* quads gathered into one geometry, UVs in metres */
const FACES = { x: [0, 4, 6, 2], X: [5, 1, 3, 7], y: [0, 1, 5, 4], Y: [6, 7, 3, 2], z: [1, 0, 2, 3], Z: [4, 5, 7, 6] };
const UNIT = [[0, 0], [1, 0], [1, 1], [0, 1]];
function batch() {
  const P = [], N = [], U = [], I = [], u = new THREE.Vector3(), v = new THREE.Vector3();
  const q = {
    quad(a, b, c, d, uv) {
      const i = P.length / 3, n = u.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(v.set(d[0] - a[0], d[1] - a[1], d[2] - a[2])).normalize(), ax = Math.abs(n.x) > .5 ? [2, 1] : Math.abs(n.y) > .8 ? [0, 2] : [0, 1];
      [a, b, c, d].forEach((p, k) => { P.push(...p); N.push(n.x, n.y, n.z); U.push(...(uv ? uv[k] : [p[ax[0]], p[ax[1]]])); });
      I.push(i, i + 1, i + 2, i, i + 2, i + 3);
      return q;
    },
    box(x0, x1, y0, y1, z0, z1, skip = '') {
      for (const f in FACES) if (!skip.includes(f)) q.quad(...FACES[f].map(i => [i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0]));
      return q;
    },
    lay(x0, x1, z0, z1, y, side) {   // gradient on the floor, v = 1 along z0 (side: along x0)
      return side ? q.quad([x1, y, z0], [x1, y, z1], [x0, y, z1], [x0, y, z0], UNIT) : q.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], UNIT);
    },
    geo() {
      const g = new THREE.BufferGeometry(); [['position', P, 3], ['normal', N, 3], ['uv', U, 2]].forEach(([k, a, n]) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)));
      g.setIndex(I); return g;
    },
  };
  return q;
}
/* builds a part of the scene once, joined into one mesh per material; it stays in the kit's cache,
   so after terracePrep the room function only hangs meshes into the scene */
function part(kit, build) {
  const list = kit.own('terrace:part:' + build.name, () => {
    const g = new THREE.Group(), by = new Map();
    build({ ...kit, g, add(geo, mat, cast = true, receive = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; g.add(m); return m; } });
    g.updateMatrixWorld(true);
    g.traverse(o => {
      if (!o.isMesh) return;
      const own = o.geometry.isInstancedBufferGeometry, geo = o.geometry.userData.keep ? o.geometry.clone().applyMatrix4(o.matrixWorld) : o.geometry, key = own ? o.uuid : o.material.uuid + o.renderOrder;
      if (!o.material.vertexColors) geo.deleteAttribute('color');
      const b = by.get(key) || { geos: [], mat: o.material, order: o.renderOrder }; by.set(key, b);
      b.geos.push(geo); b.cast ||= o.castShadow; b.receive ||= o.receiveShadow;
    });
    return [...by.values()].map(b => { b.geo = b.geos[1] ? merge(b.geos) : b.geos[0]; b.geo.userData.keep = true; delete b.geos; return b; });
  });
  list.forEach(b => { const m = kit.add(b.geo, b.mat, !!b.cast, !!b.receive); m.renderOrder = b.order; m.frustumCulled = false; });
}

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const grad = (g, at, stops) => { const q = g.createLinearGradient(...at); stops.forEach(s => q.addColorStop(...s)); g.fillStyle = q; };
/* ash boards, 14 cm wide; one tile = 24 boards x 4.25 m */
function deckMat(kit) {
  const n = 24, W = direct(kit) ? 1024 : 2048, H = W / 2, bw = W / n, r = rng(12), k = W / 2048;
  const [c, g] = canvas(W, H), [c2, g2] = canvas(H, H / 2);   // red = height, green = roughness
  for (let i = 0; i < n; i++) {
    const x = i * bw, cut = H * (.2 + r() * .6);
    [[0, cut], [cut, H]].forEach(([y0, y1]) => {
      const R = 112 + r() * 34, wob = r() * 9, amp = (1 + r() * 3) * k;
      g.fillStyle = `rgb(${R | 0},${R * .81 | 0},${R * (.64 + r() * .05) | 0})`; g.fillRect(x, y0, bw, y1 - y0);
      g.save(); g.beginPath(); g.rect(x, y0, bw, y1 - y0); g.clip();
      for (let j = 0; j < 26; j++) {
        const gx = x + r() * bw, dark = r() < .62;
        g.strokeStyle = `rgba(${dark ? '46,33,24' : '196,162,128'},${.05 + r() * (dark ? .26 : .13)})`; g.lineWidth = (.5 + r() * r() * 3.2) * k;
        g.beginPath(); for (let y = y0; y <= y1 + 32 * k; y += 32 * k) g.lineTo(gx + Math.sin(y / k * .012 + wob + j * .05) * amp, y); g.stroke();
      }
      g.restore();
      g.fillStyle = 'rgba(16,13,10,.8)'; g.fillRect(x, y1 - 1.5 * k, bw, 3 * k);
      [14 * k, y1 - y0 - 14 * k].forEach(o => [.24, .76].forEach(f => g.fillRect(x + bw * f - 1.5 * k, y0 + o - 1.5 * k, 3 * k, 3 * k)));
      g2.fillStyle = `rgb(${168 + r() * 40 | 0},${112 + r() * 54 | 0},0)`; g2.fillRect(x / 2, y0 / 2, bw / 2, (y1 - y0) / 2);
    });
    grad(g, [x, 0, x + bw, 0], [[0, 1], [.03, .9], [.06, .1], [.94, .1], [.985, .9], [1, 1]].map(([o, a]) => [o, `rgba(9,7,6,${a})`]));
    g.fillRect(x, 0, bw, H);
    g2.fillStyle = '#0f0'; [0, .945].forEach(f => g2.fillRect((x + f * bw) / 2, 0, bw * .0275, H / 2));   // matt arrises: a glossy one draws a white scratch
  }
  const [map, aux] = [c, c2].map(q => { const t = tex(kit, q); t.repeat.set(1 / 3.36, 1 / 4.25); return t; }); aux.colorSpace = THREE.NoColorSpace;
  return new THREE.MeshStandardMaterial({ map, color: new THREE.Color(1.12, 1, .9), roughnessMap: aux, bumpMap: aux, bumpScale: .7, roughness: 1 });
}
/* two windows, side by side in one map: sheer curtains in a lit room, drawn back curtains in a dark one */
function windowTex(kit) {
  const w = 256, r = rng(19), [c, g] = canvas(w * 2, w);
  [['#c4b19b', '#74675b'], ['#5a5c63', '#383a3f']].forEach((col, i) => {
    const x0 = i * w; grad(g, [0, 0, 0, w], [[0, col[0]], [1, col[1]]]); g.fillRect(x0, 0, w, w);
    for (let x = x0; x < x0 + w; x += 4 + r() * 9) if (!i || Math.abs(x - x0 - w / 2) > w * .21) {
      grad(g, [x, 0, x + 12, 0], [0, .12 + r() * .34, 0].map((a, j) => [j / 2, `rgba(${i ? '150,150,154' : '52,36,26'},${a})`])); g.fillRect(x, 0, 12, w);
    }
    [[0, 34], [26, 0]].forEach(([x, y]) => { grad(g, [x0, 0, x0 + x, y], [[0, 'rgba(8,6,5,.75)'], [1, 'rgba(8,6,5,0)']]); g.fillRect(x0, 0, x || w, y || w); });
  });
  const t = tex(kit, c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
/* charcoal walls and light limestone share one map: a calm version of the studio's plaster */
const mineral = (kit, name, color, roughness) => kit.own('terrace:' + name, () => {
  const map = kit.own('terrace:mineral', () => { const [c, g] = canvas(512, 512); g.fillStyle = 'rgb(118,122,130)'; g.fillRect(0, 0, 512, 512); g.globalAlpha = .45; g.drawImage(kit.mats.plaster.map.image, 0, 0, 512, 512); return tex(kit, c, 2); });
  return new THREE.MeshStandardMaterial({ map, color: new THREE.Color(...color), roughness });
});
const dim = (kit, k) => direct(kit) ? k * .34 : k;
const MAT = {
  deck: k => k.own('terrace:deck', () => deckMat(k)),
  wood: k => k.own('terrace:wood', () => {   // cedar, grain along u: the timber of the armrests, turned and stretched
    const map = lit(k, 'timber').map.clone(); map.rotation = P2; map.repeat.set(1 / .55, 1 / 2.2);
    return new THREE.MeshStandardMaterial({ map, color: new THREE.Color(.55, .40, .29), roughness: .58 });
  }),
  stone: k => mineral(k, 'stone', [2.85, 2.65, 2.3], .6),
  plaster: k => mineral(k, 'plaster', [.92, 1, 1.06], .88),
  window: k => k.own('terrace:window', () => new THREE.MeshBasicMaterial({ map: windowTex(k), color: new THREE.Color(.36, .36, .36) })),
  led: k => k.own('terrace:led', () => new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffd9a8', emissiveIntensity: 3.6 })),   // hotter lines this thin alias
  wash: k => k.own('terrace:wash', () => { const m = glowMat('#ffcd96', dim(k, .55), tex(k, field(4, 128, (u, v) => (.1 * v + .9 * v ** 3.3) ** 2.2))); m.map.wrapT = THREE.ClampToEdgeWrapping; m.side = THREE.DoubleSide; return m; }),
  pool: k => k.own('terrace:pool', () => glowMat('#ffd6a6', dim(k, .4))),
  ao: k => k.own('terrace:ao', () => { const m = shadowMat('edge', .62); m.side = THREE.DoubleSide; return m; }),
  baked: k => k.own('terrace:baked', () => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })),
};

/* the lit room behind the sliding doors: a painted wall behind a few real things */
const HX = 9.6, HY = 2.92, B = 13;
const DOOR = { x0: -2.6, x1: 2.3, h: 2.5 }, ROOM = { x0: -3.3, x1: 3.0, z1: -8.7, h: 2.66 }, LAMP = [-.35, 1.62, -6.75];
function roomPaint(kit) {
  const w = 1024, h = 432, [c, g] = canvas(w, h), r = rng(77), m = w / (ROOM.x1 - ROOM.x0), Y = y => h - y * m, rect = (col, ...a) => { g.fillStyle = col; g.fillRect(...a); };
  grad(g, [0, 0, 0, h], [[0, '#f2d3a8'], [.07, '#cda985'], [.3, '#9c806a'], [1, '#645245']]); g.fillRect(0, 0, w, h);
  const sx = 3.75 * m, sw = 2.15 * m, sy = Y(2.35), sh = 1.95 * m, q = sh / 4;
  for (let row = 0; row < 4; row++) {
    const y0 = sy + row * q, base = y0 + q - 3;
    grad(g, [0, y0, 0, base], [[0, '#ffdfae'], [.12, '#dcb283'], [1, '#645040']]); g.fillRect(sx, y0, sw, q);
    for (let x = sx + 14 + r() * 18; x < sx + sw - 34; x += 14 + r() * 34) {
      if (r() < .65) for (let b = 3 + r() * 6 | 0; b > 0 && x < sx + sw - 16; b--) { const bw = 5 + r() * 6, bh = 34 + r() * 20; rect(['#4a372e', '#6e5b4a', '#2c2a2e', '#8a735c', '#3b3f45', '#a08d74'][r() * 6 | 0], x, base - bh, bw, bh); x += bw + 1; }
      else { const R = 9 + r() * 9; rect(['#1d1a19', '#7a5a48', '#cdbda6'][r() * 3 | 0], x + R * .7, base - R * 3, R * .6, R); g.beginPath(); g.ellipse(x + R, base - R * 1.2, R, R * 1.25, 0, 0, 7); g.fill(); x += R * 2; }
    }
  }
  for (let row = 0; row <= 4; row++) rect('#201915', sx, sy + row * q - 3, sw, 6); [0, .5, 1].forEach(f => rect('#201915', sx + f * sw - 3, sy, 6, sh));
  const px = 1.35 * m, py = Y(2.12), pw = 1.75 * m, ph = 1.15 * m;
  rect('#15110f', px - 4, py - 4, pw + 8, ph + 8); rect('#cbb698', px, py, pw, ph);
  g.save(); g.beginPath(); g.rect(px, py, pw, ph); g.clip(); g.globalAlpha = .88;
  [['#3d4650', .22, .62, .55, .5], ['#8d5c42', .69, .3, .34, .42], ['#1f2226', .72, .85, .75, .28], ['#e0cdb0', .32, .2, .3, .22]].forEach(([col, x, y, a, b]) => { g.fillStyle = col; g.beginPath(); g.ellipse(px + x * pw, py + y * ph, a * pw * .55, b * ph * .8, -.35, 0, 7); g.fill(); });
  g.restore();
  return tex(kit, c);
}
/* light baked into vertex colours, from the pendants over the table */
function bake(g, hex, amb = .22, k = 1.5) {
  const n = g.attributes.normal, c = new THREE.Color(hex).multiply(new THREE.Color(1, .84, .66)), L = new THREE.Vector3(), v = new THREE.Vector3();
  return tint(g, c, (x, y, z, ny, i) => { L.set(...LAMP).sub(v.set(x, y, z)); return amb * (1 + .35 * ny) + k * Math.max(0, L.dot(v.fromBufferAttribute(n, i)) / L.length()) / (1 + L.lengthSq() * .55); });
}
function interior(kit) {
  const { x0, x1, z1, h } = ROOM, z0 = FZ - .3, mid = (z0 + z1) / 2, len = z0 - z1, cx = (x0 + x1) / 2, [LX, LY, LZ] = LAMP, add = (g, m = MAT.baked(kit)) => kit.add(g, m, false, false);
  add(new THREE.PlaneGeometry(x1 - x0, h).translate(cx, h / 2, z1), kit.own('terrace:room', () => new THREE.MeshBasicMaterial({ map: roomPaint(kit), color: new THREE.Color(.66, .64, .62) })));
  const plane = (w, d) => new THREE.PlaneGeometry(w, d, 10, 8);
  add(bake(plane(x1 - x0, len).rotateX(-P2).translate(cx, .012, mid), '#806e68'));
  add(bake(plane(x1 - x0, len).rotateX(P2).translate(cx, h, mid), '#bdb0a0', .34));
  [[x0, P2], [x1, -P2]].forEach(([x, a]) => add(bake(plane(len, h).rotateY(a).translate(x, h / 2, mid), '#a99c8c', .26)));
  const b = batch(), t = batch().box(LX - 1.05, LX + 1.05, .72, .76, LZ - .45, LZ + .45).box(1.1, 2.9, .0, .62, z1 + .02, z1 + .45);
  const leg = (q, x, z, r, h) => q.box(LX + x - r, LX + x + r, 0, h, LZ + z - r, LZ + z + r);
  [-1, 1].forEach(s => {
    [-.95, .95].forEach(x => leg(t, x, .36 * s, .03, .72));
    [-.62, .08, .72].forEach(x => {
      b.box(LX + x - .22, LX + x + .22, .43, .48, LZ + .72 * s - .22, LZ + .72 * s + .22).box(LX + x - .21, LX + x + .21, .48, .86, LZ + .93 * s - .02, LZ + .93 * s + .02);
      [-.19, .19].forEach(a => [.53, .91].forEach(z => leg(b, x + a, z * s, .014, .43)));
    });
  });
  add(bake(t.geo(), '#8e7566', .20, 1.9)); add(bake(b.geo(), '#4d474c', .30, 1.4));
  // curtains drawn back to both ends: folds are only painted, real ones sparkle when seen edge-on
  [[x0 + .42, DOOR.x0 + .62], [DOOR.x1 - .52, x1 - .12]].forEach(([a, z]) => add(tint(new THREE.PlaneGeometry(z - a, 2.55, 60, 1).translate((a + z) / 2, 1.3, FZ - .46), '#c4a380', x => .36 + .14 * Math.abs(Math.cos(x * 62 + Math.sin(x * 9) * 2)))));
  [-.62, 0, .62].forEach((o, i) => {
    const y = LY + [.04, .16, 0][i], tube = (r0, r1, l, at, m) => add(bake(new THREE.CylinderGeometry(r0, r1, l, 20).translate(LX + o, at, LZ), '#33302e', .4, 0), m);
    tube(.05, .13, .17, y + .09); tube(.004, .004, h - y - .17, (h + y + .17) / 2); tube(.115, .115, .012, y - .001, kit.mats.lamp);
  });
}
/* door glass: only the mirrored evening sky; scene lights would burn white spots into it */
const paneMat = kit => shader(kit, 'pane', /* glsl */`
  void main() {
    vec3 v = normalize(vW - cameraPosition), r = reflect(v, vec3(0, 0, 1));
    show(min(mix(vec3(.070, .060, .060), skyCol(r) * .75, smoothstep(-.02, .05, r.y - .03 * noise(vec2(r.x * 30., 2.)))) * (.055 + .945 * pow(1. - abs(v.z), 5.)), .5) * ${dim(kit, 1) + .1});
  }`, { blending: THREE.AdditiveBlending, depthWrite: false });

/* everything that does not depend on the railing length */
function house(kit) {
  const { x0, x1, h } = DOOR, wall = batch(), black = batch(), stone = batch(), wood = batch(), win = batch();
  // slab: the point fixings bolt onto its face
  const c = .008;
  stone.quad([-B, -.36, 0], [B, -.36, 0], [B, -c, 0], [-B, -c, 0]).quad([-B, -c, 0], [B, -c, 0], [B, 0, -c], [-B, 0, -c]).box(-B, B, -.36, 0, -.35, -c, 'xXzZ');
  wall.box(-B, B, G, -.36, -14, -.13, 'yYz');
  // four bars round an opening from [x0, y0] to [x1, y1], f wide, z0 to z1 deep
  const frame = (x0, x1, y0, y1, z0, z1, f) => black.box(x0, x0 + f, y0, y1, z0, z1).box(x1 - f, x1, y0, y1, z0, z1).box(x0, x1, y1 - f, y1, z0, z1).box(x0, x1, y0, y0 + f, z0, z1);
  const windowAt = (x, w, y0, y1, z, k) => {
    const a = x - w, b = x + w, u = k / 2 + .004, v = u + .492;
    win.quad([a, y0, z], [b, y0, z], [b, y1, z], [a, y1, z], [[u, 0], [v, 0], [v, 1], [u, 1]]);
    frame(a - .04, b + .04, y0 - .03, y1 + .03, z - .006, z + .045, .05).box(x - .03, x + .03, y0, y1, z, z + .035, 'zyY');
  };
  for (let k = 0; k < 4; k++) for (let i = 0; i < 7; i++) {
    const x = -10.8 + i * 3.6, y1 = -1.42 - k * 3.25, y0 = y1 - 1.95;
    windowAt(x, 1.15, y0, y1, -.122, k ? +((k * 3 + i * 5) % 7 > 1) : +(i !== 1 && i !== 4));
    stone.box(x - 1.25, x + 1.25, y0 - .09, y0 - .03, -.13, -.05, 'z');
  }
  const z0 = FZ - .3, z1 = FZ, up = HY + .08;
  wall.box(-HX, x0, 0, up, z0, z1, 'yY').box(x1, HX, 0, up, z0, z1, 'yY').box(x0, x1, h, up, z0, z1, 'xXY');
  [-1, 1].forEach(s => {
    windowAt(6.4 * s, 1.15, .06, 2.44, FZ + .006, 0);
    wall.box(HX * s - .15, HX * s + .15, 0, up, -13, z0, 'yYZ').box((B - .12) * s - .12, (B - .12) * s + .12, 0, 1.05, -14, -.27, 'y');
  });
  // roof plate with a wood soffit; roof of the storey below left and right
  const X = HX + .75, zf = FZ + 1.6, zr = -13.9;
  wood.quad([-X, HY, zr], [X, HY, zr], [X, HY, zf], [-X, HY, zf]);
  wall.box(-X - .03, X + .03, HY + .002, HY + .22, zr, zf + .03).quad([-B, -.05, 0], [B, -.05, 0], [B, -.05, -14], [-B, -.05, -14]);
  // sliding doors: four leaves on two tracks, the third one pushed open
  const w = (x1 - x0) / 4, panes = batch();
  frame(x0 - .01, x1 + .01, -.045, h + .01, z0 + .05, z1 + .012, .06);
  [[0, 0], [1, 1], [3, 1], [3, 0]].forEach(([i, t]) => {
    const a = x0 + i * w + (i ? -.03 : .03), b = a + w + .03, z = FZ - .13 - t * .07;
    frame(a, b, .015, h - .07, z - .025, z + .025, .06);
    panes.quad([a, .08, z], [b, .08, z], [b, h - .13, z], [a, h - .13, z]);
  });
  black.box(ROOM.x0, ROOM.x1, ROOM.h + .02, ROOM.h + .03, ROOM.z1, z0);   // keeps the room light off the soffit outside
  for (let x = 3.55; x < 4.62; x += .068) wood.box(x, x + .046, .02, HY, z1, z1 + .03, 'yYz');
  black.box(3.52, 4.64, .0, HY, z1, z1 + .004, 'yYz');
  kit.add(stone.geo(), MAT.stone(kit), false); kit.add(wall.geo(), MAT.plaster(kit)); kit.add(wood.geo(), MAT.wood(kit)); kit.add(black.geo(), kit.mats.black);
  kit.add(win.geo(), MAT.window(kit), false, false); kit.add(panes.geo(), paneMat(kit), false, false).renderOrder = 2;

  // black downlights and their pools on the deck; no lit disc: from far below it is only a bright dash
  const pools = batch();
  [-7.4, -5.2, -3.1, -1.05, 1.0, 3.05, 5.1, 7.3].forEach(x => {
    kit.add(new THREE.CylinderGeometry(.04, .04, .04, 16).translate(x, HY - .02, -3.75), kit.mats.black, false);
    pools.lay(x - 1.15, x + 1.15, -4.6, -2.62, .0045);
  });
  kit.add(pools.geo(), MAT.pool(kit), false, false).renderOrder = 2;
  kit.add(batch().box(-B, B, -.378, -.366, -.08, -.06).geo(), MAT.led(kit), false, false);
  kit.add(batch().quad([-B, -1.30, -.126], [B, -1.30, -.126], [B, -.36, -.126], [-B, -.36, -.126], UNIT).geo(), MAT.wash(kit), false, false).renderOrder = 2;
}

const LANTERNS = [[2.72, 0, -4.12, .5], [2.98, 0, -3.92, .34], [-1.70, .36, -2.42, .24]];   // x, y, z, height
const FURNITURE = [   // factory, options, x, z, turn, scale
  [rug, { w: 2.5, d: 1.8 }, -1.80, -2.32, P2], [sofa, { w: 2.1 }, -2.72, -2.32, P2], [coffeeTable, {}, -1.62, -2.30, 0], [armchair, {}, -1.42, -3.86, .12],
  [grassBox, { w: 1.9, d: .32, h: .42, grass: .62, seed: 2, color: 'black' }, -3.50, -1.62, P2],
  ...[['black', -3.32, -4.02, 0, 1], ['white', -3.34, -3.12, 2.3, .66], ['white', 3.24, -4.16, 4, .86]].map(([pot, ...at]) => [dracaena, { h: 1.75, seed: 3, pot }, ...at]),
];
const build = (kit, [make, o]) => make({ ...kit, low: true }, o);   // low: seen from five metres, half the leaves are enough
function lounge(kit) {
  const put = (o, x, z, ry, k = 1, y = 0) => { o.position.set(x, y, z); o.rotation.y = ry; o.scale.multiplyScalar(k); kit.g.add(o); };
  FURNITURE.forEach(f => put(build(kit, f), ...f.slice(2)));
  LANTERNS.forEach(([x, y, z, h], i) => put(lantern(kit, { h }), x, z, i * .4, 1, y));
  [-3.06, 2.92].forEach(x => put(sconce(kit), x, FZ, 0, 1, 1.95));
}
/* cedar screen at the left edge, festoon lights from its front post to the back post and to the roof edge */
function screen(kit) {
  const wood = batch(), black = batch(), at = [];
  for (let y = .10; y < 2.12; y += .07) wood.box(-.012, .012, y, y + .044, FZ + .02, -.36);
  [FZ + .06, -3.2, -1.78, -.33].forEach((z, i) => black.box(-.075, -.012, 0, i % 3 ? 2.17 : 2.74, z - .035, z + .035));
  black.box(-.08, .03, 2.15, 2.18, FZ, -.295);
  kit.add(wood.geo(), MAT.wood(kit), false); kit.add(black.geo(), kit.mats.black, false);
  kit.g.add(bulbs(kit, [[2.6, HY + .02, FZ + 1.62], [-.045, 2.70, -.33], [-.045, 2.70, FZ + .08]], { sag: .24, n: 8, at }));
  kit.add(instanced(new THREE.PlaneGeometry(1, 1), at.map(p => halo(kit, p, .32))), glowDots(kit), false, false).renderOrder = 2;
}
const side = kit => kit.own('terrace:side', () => new THREE.Group());

/* the heavy work in steps short enough for one frame each */
export function* terracePrep(kit) {
  const steps = [
    () => MAT.plaster(kit), () => MAT.deck(kit), () => { MAT.wood(kit); MAT.window(kit); }, ...['leaf', 'earth', 'linen', 'rug', 'timber'].map(k => () => lit(kit, k)),
    ...FURNITURE.map(f => () => build(kit, f)), ...[city, house, interior, lounge, screen].map(f => () => part({ ...kit, add: () => ({}) }, f)),
  ];
  for (const f of steps) { f(); yield; }
}
export function terraceRoom(kit) {
  kit.scene.environmentIntensity = 0.9;
  [city, house, interior, lounge].forEach(f => part(kit, f));
  const s = side(kit); s.clear(); kit.g.add(s);
  part({ ...kit, add(geo, mat, cast, receive) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; s.add(m); return m; } }, screen);
  const L = kit.lights, set = (l, col, k, p, t, o) => { l.color.set(col); l.intensity = k; l.position.set(...p); if (t) l.target.position.set(...t); Object.assign(l, o); };
  L.hemi.color.set('#dbe3fb'); L.hemi.groundColor.set('#6a5a50'); L.hemi.intensity = 0.95;
  // Polished metal and glass mirror every lamp as a burnt spot, so none may reach the railing:
  // the cone of the room light ends at the deck border and L.sun stays off
  set(L.key, '#ffd8b4', 84, [-.2, 2.3, -7.4], [-.2, 0, -6.78], { distance: 14, angle: 1.01, penumbra: .14 });   // the room spilling out through the doors
  set(L.fill, '#ffd8b4', 26, [-1.7, HY - .05, -3.2], [-1.8, 0, -2.2], { distance: 6, angle: .95, penumbra: 1 });
  [-3.06, 2.92].forEach((x, i) => set(L.sconces[i], '#ffcf98', .9, [x, 1.95, FZ + .3], null, { distance: 3.2 }));
}

/* what follows the railing length */
export function terraceSpan(kit, L) {
  const W = Math.max(7.6, L + 1.2), a = L / 2 + .08, hw = W / 2, xr = hw - .24;
  side(kit).position.x = -hw;
  const deck = batch(), wall = batch(), cap = batch(), led = batch(), wash = batch(), ao = batch();
  deck.quad([-hw, 0, -.35], [hw, 0, -.35], [hw, 0, FZ], [-hw, 0, FZ]);
  [-1, 1].forEach(s => {
    const x = (u, v) => s < 0 ? [-v, -u] : [u, v], end = s < 0 ? hw - .08 : xr, [p, q] = x(a, end);
    wall.box(...x(a, B), 0, 1.01, -.27, -.03, 'yY'); cap.box(...x(a - .015, B), 1.01, 1.05, -.30, 0);
    led.box(...x(a + .06, end), .008, .02, -.285, -.272, 'y');   // starts behind the corner: its end would glint
    wash.lay(p, q, -.27, -1.03, .004).quad([q, 0, -.274], [p, 0, -.274], [p, .4, -.274], [q, .4, -.274], [[0, 1], [1, 1], [1, 0], [0, 0]]);
  });
  wall.box(xr, hw, 0, 1.01, FZ, -.27, 'yY'); cap.box(xr - .03, hw + .03, 1.01, 1.05, FZ, -.30); led.box(xr - .015, xr - .002, .008, .02, FZ + .03, -.29);
  wash.lay(xr, xr - .76, FZ, -.36, .0042, true).quad([xr - .004, 0, FZ], [xr - .004, 0, -.27], [xr - .004, .4, -.27], [xr - .004, .4, FZ], [[0, 1], [1, 1], [1, 0], [0, 0]]);
  ao.lay(-hw, hw, FZ, FZ + .55, .003).lay(-hw, -hw + .5, FZ, -.3, .0032, true);
  kit.add(deck.geo(), MAT.deck(kit), false); kit.add(wall.geo(), MAT.plaster(kit)); kit.add(cap.geo(), MAT.stone(kit)); kit.add(led.geo(), MAT.led(kit), false, false);
  kit.add(wash.geo(), MAT.wash(kit), false, false).renderOrder = 2; kit.add(ao.geo(), MAT.ao(kit), false, false).renderOrder = 1;
}

/* what the chrome and the glass reflect */
export function terraceEnv() {
  const s = new THREE.Scene(), dome = new THREE.SphereGeometry(50, 32, 24), p = dome.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 50, f = p.getZ(i) / 50 * .5 + .5, e = Math.max(y, 0), dn = y < 0 ? Math.exp(y * 6) : 1, a = Math.exp(-e * 3), b = f * Math.exp(-e * 12);
    col.push(lerp(.11, .09 + .16 * a + .75 * b, dn), lerp(.085, .11 + .22 * a + .36 * b, dn), lerp(.068, .16 + .36 * a, dn));
  }
  dome.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  s.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  [[16, 3.2, .12, .10, .085, 0, 1.2, -5.2], [5, 2.4, 1.5, 1.02, .62, 0, .8, -5], [9, .10, 10, 8, 5.6, 0, 2.5, -4.6], [.16, 5, 7, 8, 9.5, -5.5, 2.4, 4.2], [7, .14, 6, 7, 8.5, 2, 5, 3.4]].forEach(([w, h, r, g, b, ...at]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide })); m.position.set(...at); s.add(m);
  });
  return s;
}

/* camera for a railing of length L: far enough for all of it, up to about 6 m */
export function terraceViews(L, aspect) {
  const long = ss(5.5, 10, L), short = 1 - ss(1, 3.5, L), l = Math.min(L, 6.2) - .5 * long;
  const ty = Math.tan((aspect < 1.25 ? 25 : 20) * Math.PI / 180), tx = ty * aspect;
  const v = { tgt: [-.1, .82 + clamp((l - 3) * .11, 0, .34), 0], az: .5 + .12 * long, pol: 1.42 };
  const ca = Math.cos(v.az), sa = Math.sin(v.az), cp = Math.cos(v.pol), sp = Math.sin(v.pol); let d = 4.2 - .8 * short;
  [-l / 2, l / 2].forEach(x => [-.3, 1.15].forEach(y => {
    const X = x - v.tgt[0], Y = y - v.tgt[1], near = sp * X * sa + cp * Y;
    d = Math.max(d, Math.abs(X * ca) / (tx * .86) + near, Math.abs(Y * sp - cp * X * sa) / (ty * .8) + near);
  }));
  return {
    out: { ...v, dist: Math.min(d, 11.5) },
    in: { tgt: [-.4 + .4 * short, .92, 0], az: Math.PI - .60, pol: 1.43, dist: 5 - 1.1 * short },
  };
}
