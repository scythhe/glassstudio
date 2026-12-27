/* GLASS STUDIO — mirrors over a vanity: outline, real reflection, LED strip with its light on the wall, metal frame,
   antique patina. Metres; the mirror hangs on the wall z = 0, its face is the plane z = 0.034. */
import * as THREE from 'three';
import { sheet } from './studio3d.js';
import { paneGeo } from './glass3d.js';
import { cv, clouds, rng } from './materials3d.js';
import * as VANITY from './scene-vanity.js';

const P2 = Math.PI / 2, RW = 3.3, RH = 2.65, Z = 0.034;
const TONES = { silver: '#c3c8cc', graphite: '#5e6368', bronze: '#b88f66', antique: '#a89e8a' };
const TEMPS = { warm: '#ffc68a', neutral: '#fff0dc', cool: '#d6e8ff' };
const KINDS = { rect: 0, rounded: 1, oval: 2, arch: 3 };

/* outlines, centred on the origin, counter-clockwise */
function outline(kind, w, h, n = 48) {
  const hw = w / 2, hh = h / 2, pts = [];
  if (kind === 'rect') return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  if (kind === 'oval') { for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI; pts.push([Math.cos(a) * hw, Math.sin(a) * hh]); } return pts; }
  if (kind === 'rounded') {
    const r = Math.min(w, h) * 0.14, seg = 12;
    [[hw - r, -hh + r, -P2], [hw - r, hh - r, 0], [-hw + r, hh - r, P2], [-hw + r, -hh + r, Math.PI]].forEach(([cx, cy, a0]) => {
      for (let i = 0; i <= seg; i++) { const a = a0 + i / seg * P2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    });
    return pts;
  }
  const ry = Math.min(hw, h * 0.6), cy = hh - ry;                                    // arch: straight sides, (semi-)elliptical top
  pts.push([-hw, -hh], [hw, -hh]);
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI; pts.push([Math.cos(a) * hw, cy + Math.sin(a) * ry]); }
  return pts;
}
const v2 = p => p.map(q => new THREE.Vector2(...q));

/* ---------------- shaders ---------------- */
/* signed distance to the outline, in metres */
const SDF = `uniform vec2 half_; uniform int kind;
  float ell(vec2 p, vec2 r) { float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.0) / max(b, 1e-4); }
  float sd(vec2 p) {
    if (kind == 2) return ell(p, half_);
    if (kind == 3) { float ry = min(half_.x, half_.y * 1.2), cy = half_.y - ry; if (p.y > cy) return ell(p - vec2(0.0, cy), vec2(half_.x, ry)); vec2 d = vec2(abs(p.x) - half_.x, -half_.y - p.y); return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
    float r = kind == 1 ? min(half_.x, half_.y) * 0.28 : 0.0; vec2 d = abs(p) - half_ + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
  }`;
const shader = (uniforms, vertexShader, fragmentShader, o) => new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])), vertexShader, fragmentShader, ...o });
/* light of the LED strip on the wall: follows the outline and picks up the stone's own colour */
const haloMat = wall => shader({ map: wall, col: new THREE.Color(TEMPS.warm), k: 0, half_: new THREE.Vector2(), kind: 0, margin: 1 },
  'varying vec2 vP, vW;\nvoid main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = position.xy; vW = w.xy; gl_Position = projectionMatrix * viewMatrix * w; }',
  `uniform sampler2D map; uniform vec3 col; uniform float k, margin; varying vec2 vP, vW; ${SDF}
  void main() {
    float d = max(sd(vP), 0.0), e = 1.0 / (1.0 + pow(d / 0.05, 1.7)) + 0.1 * exp(-d * 4.5);
    gl_FragColor = vec4((texture2D(map, vW / 2.4).rgb * 1.15 + 0.01) * col * k * e * smoothstep(margin, margin * 0.35, d), 1.0);
  }`, { depthWrite: false, blending: THREE.AdditiveBlending });
/* steam on the glass; clear 0..1 = size of the heated, always clear zone in the middle */
const steamMat = () => shader({ map: steamTex(), a: 0, clear: 0, half_: new THREE.Vector2() },
  'varying vec2 vP;\nvoid main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  `uniform sampler2D map; uniform float a, clear; uniform vec2 half_; varying vec2 vP;
  void main() {
    float m = texture2D(map, vP * 0.9 + 0.5).r; vec2 q = abs(vP) / half_; float r = pow(pow(q.x, 4.0) + pow(q.y, 4.0), 0.25);
    float z = 1.0 - smoothstep(clear * 0.74 - 0.10, clear * 0.74 + 0.04, r + (m - 0.6) * 0.12);
    gl_FragColor = vec4(vec3(0.42, 0.44, 0.45) * (0.45 + 0.6 * m), a * (0.42 + 0.5 * m) * (1.0 - z * step(0.01, clear)));
  }`, { transparent: true, depthWrite: false });
/* greyscale mask of the steam: clouds, fine droplets and a few runs */
function steamTex() {
  const px = 512, r = rng(31), [c, g] = cv(px); g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, px, px);
  clouds(g, px, 4, r, 0.35); clouds(g, px, 13, r, 0.2);
  for (let i = 0; i < 1500; i++) { const s = 0.5 + r() * r() * 2.8; g.fillStyle = `rgba(${r() < 0.6 ? '255,255,255' : '60,60,60'},${0.12 + r() * 0.3})`; g.beginPath(); g.arc(r() * px, r() * px, s, 0, 6.3); g.fill(); }
  for (let i = 0; i < 13; i++) {                                                     // drops that ran down and wiped a thin track
    let x = r() * px, y = r() * px * 0.6; const w = 1 + r() * 1.6, l = 30 + r() * 120;
    for (let d = 0; d < l; d += 6) { g.strokeStyle = `rgba(40,40,40,${0.1 + 0.35 * d / l})`; g.lineWidth = w * (0.5 + 0.6 * d / l); g.beginPath(); g.moveTo(x, y); x += (r() - 0.5) * 2.4; y += 6; g.lineTo(x, y); g.stroke(); }
    g.fillStyle = 'rgba(30,30,30,.6)'; g.beginPath(); g.ellipse(x, y, w * 1.1, w * 1.6, 0, 0, 6.3); g.fill();
  }
  return new THREE.CanvasTexture(c);
}
/* antique mirror: brownish clouds, darker towards the edges */
function patina() {
  const r = rng(9), [c, g] = cv(512), blob = (x, y, r0, r1, a, b) => { const q = g.createRadialGradient(x, y, r0, x, y, r1); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(x - r1, y - r1, r1 * 2, r1 * 2); };
  for (let i = 0; i < 220; i++) blob(r() * 512, r() * 512, 0, 4 + r() * 46, `rgba(${r() < 0.5 ? '40,32,22' : '120,100,70'},${0.18 + r() * 0.3})`, 'rgba(0,0,0,0)');
  blob(256, 256, 160, 380, 'rgba(0,0,0,0)', 'rgba(50,40,28,.55)');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ---------------- reflection ----------------
   the room is drawn once more by an eye behind the wall, mirrored at the plane of the glass; every point of the
   mirror then looks up what that eye sees through it */
function reflection() {
  const eye = new THREE.PerspectiveCamera(), target = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, samples: 4 }), m = new THREE.Matrix4(), plane = new THREE.Plane(), dir = new THREE.Vector3(), a = new THREE.Vector4(), b = new THREE.Vector4();
  const mat = shader({ map: target.texture, m, tone: new THREE.Color(TONES.silver) },
    'uniform mat4 m; varying vec4 vP;\nvoid main() { vP = m * modelMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    'uniform sampler2D map; uniform vec3 tone; varying vec4 vP;\nvoid main() { gl_FragColor = vec4(texture2DProj(map, vP).rgb * tone * 1.8, 1.0); }');
  return {
    mat, target,
    draw(r, scene, cam) {
      cam.updateMatrixWorld(); cam.getWorldDirection(dir); eye.position.copy(cam.position); eye.position.z = 2 * Z - eye.position.z;
      eye.up.set(0, 1, 0); eye.lookAt(eye.position.x + dir.x, eye.position.y + dir.y, eye.position.z - dir.z); eye.updateMatrixWorld();
      const P = eye.projectionMatrix.copy(cam.projectionMatrix), e = P.elements;
      m.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(P).multiply(eye.matrixWorldInverse);
      // move the near plane of that eye onto the glass, so that the wall it looks through does not get in the way
      plane.setComponents(0, 0, 1, -Z - 0.003).applyMatrix4(eye.matrixWorldInverse); a.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      b.set((Math.sign(a.x) + e[8]) / e[0], (Math.sign(a.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); a.multiplyScalar(2 / a.dot(b));
      e[2] = a.x; e[6] = a.y; e[10] = a.z + 1; e[14] = a.w;
      r.shadowMap.autoUpdate = false; r.setRenderTarget(target); r.render(scene, eye); r.setRenderTarget(null); r.shadowMap.autoUpdate = true;
    },
  };
}

/* ---------------- what to build ---------------- */
function layout(d, { thumb }) {
  const L = sheet(), w = d.w, h = d.h, vc = RW / 2, bottom = Math.min(1.08, RH - 0.14 - h), cy = bottom + h / 2;
  L.mirror = { kind: d.type, w, h, cx: vc, cy, high: bottom >= 1.02 };
  L.keep = [-0.5, 0.5].flatMap(x => [-0.5, 0.5].map(y => [vc + w * x, cy + h * y, Z]));
  L.cam = { tgt: [vc, Math.min(cy, 1.55), 0.2], az: 0.42, pol: 1.42, dist: (thumb ? 1.35 : 1.6) + Math.max(w, h * 0.9) * 1.15, fit: 0.82 };
  L.dims = { w: [[vc - w / 2, bottom - 0.055, 0.05], [vc + w / 2, bottom - 0.055, 0.05]], h: [[vc + w / 2 + 0.09, bottom, 0.05], [vc + w / 2 + 0.09, bottom + h, 0.05]] };
  const ex = vc + w / 2, ey = d.type === 'oval' ? cy : bottom + h * 0.42;            // where the outline is widest an edge or a frame shows best
  L.views = { size: { ...L.cam, fit: 0.72 }, edge: { tgt: [ex - 0.04, ey, 0.03], az: 0.86, pol: 1.45, dist: 0.95 }, frame: { tgt: [ex - 0.16, ey, 0.03], az: 0.62, pol: 1.4, dist: 1.35 } };
  L.spot = { glass: [vc - w * 0.18, cy + h * 0.18, Z], edge: [ex, ey, Z], frame: [ex, ey, Z], led: [vc + w * 0.3, bottom + h * 0.92, 0.01], fog: [vc, cy, Z] };
  return L;
}
function build(st, { mirror: M }) {
  const t = st.disp.t, own = st.cache, grp = new THREE.Group(), pts = outline(M.kind, M.w, M.h), flat = () => new THREE.ShapeGeometry(new THREE.Shape(v2(pts)), 24);
  const mesh = (geo, mat, z, order = 0) => { const m = st._mesh(geo, mat); m.position.z = z; m.renderOrder = order; grp.add(m); return m; };
  const solid = (outer, hole, depth, o) => { const s = new THREE.Shape(v2(outer)); if (hole) s.holes.push(new THREE.Path(v2(hole))); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 1, ...o }); };
  const ring = k => outline(M.kind, M.w + k, M.h + k);
  grp.position.set(M.cx, M.cy, Z); st.product.add(grp);
  const { vanity, tall } = st.room.parts; vanity.visible = M.high; tall.visible = !M.high;       // tall mirrors stand free, the others hang over the basin

  own.reflect ??= reflection(); mesh(flat(), own.reflect.mat, 0);
  const q = paneGeo(pts, t), hair = new THREE.LineSegments(q.lines, st.lineMat); q.faces.dispose(); q.film.dispose();
  mesh(q.ring, own.mirrorEdge ??= new THREE.MeshStandardMaterial({ color: '#86aaa2', roughness: 0.15, metalness: 0.2 }), -t / 2 - 0.0004); hair.position.z = -t / 2 + 0.0002; hair.renderOrder = 3; grp.add(hair);
  const aged = flat(), uv = aged.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / M.w + 0.5, uv.getY(i) / M.h + 0.5);
  mesh(aged, own.patina ??= new THREE.MeshBasicMaterial({ map: patina(), transparent: true, opacity: 0, depthWrite: false }), 0.0008, 1);
  own.steam ??= steamMat(); own.steam.uniforms.half_.value.set(M.w / 2, M.h / 2); const fog = mesh(flat(), own.steam, 0.0016, 2);

  // LED strip behind the edge: glowing rim, its light on the wall, and a lamp in the pool for what stands in front
  const halo = own.halo ??= haloMat(st.mats.stoneWall.map), u = halo.uniforms, m = 0.85; u.half_.value.set(M.w / 2, M.h / 2); u.kind.value = KINDS[M.kind]; u.margin.value = m;
  const wall = mesh(new THREE.PlaneGeometry(M.w + m * 2, M.h + m * 2), halo, 0.004 - Z, 2);
  const strip = mesh(solid(ring(-0.012), ring(-0.05), 0.012), own.rim ??= new THREE.MeshStandardMaterial({ color: '#000', emissive: TEMPS.warm, emissiveIntensity: 0 }), -0.024);
  mesh(solid(ring(-0.05), null, 0.024), st.dark, -0.0305).castShadow = true;
  st.lights.led.position.set(M.cx, M.cy - M.h * 0.2, 0.42); st.lights.led.distance = 3.5;

  const frame = mesh(solid(ring(0.038), ring(0.002), 0.026, { bevelEnabled: true, bevelSize: 0.0012, bevelThickness: 0.0012, bevelSegments: 1 }), st.metals.profile, -0.02); frame.castShadow = true;
  const ghost = new THREE.Group(); ghost.position.copy(grp.position); st.product.add(ghost);
  ghost.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(p[0], p[1], 0))), st.ghostLine), st._mesh(flat(), st.ghostFill));
  st.mir = { M, grp, fog, wall, strip, frame, ghost };
}
function pose(st, ease) {
  const q = st.mir, d = st.disp, own = st.cache, k = ease(d.glassP), led = d.ledP * k, u = own.steam.uniforms;
  q.grp.visible = d.glassP > 0.002; q.grp.scale.set(Math.max(k, 0.01), Math.max(k, 0.01), 1); q.ghost.visible = d.glassP < 1;
  q.frame.visible = d.hwP > 0.002; q.frame.scale.z = Math.max(ease(d.hwP), 0.01);
  q.wall.visible = q.strip.visible = led > 0.002; own.halo.uniforms.k.value = 7.5 * led; own.rim.emissiveIntensity = 9 * led; st.lights.led.intensity = 0.55 * led * Math.sqrt(q.M.w * q.M.h);
  q.fog.visible = d.steamP > 0.002; u.a.value = d.steamP; u.clear.value = ease(d.clearP);
}
function looks(st, k) {
  const T = st.target, own = st.cache, c = own.tint ??= new THREE.Color(); if (!own.halo) return;
  own.reflect.mat.uniforms.tone.value.lerp(c.set(TONES[T.tone] || TONES.silver), k); own.patina.opacity += ((T.tone === 'antique' ? 0.9 : 0) - own.patina.opacity) * k;
  c.set(TEMPS[T.temp] || TEMPS.warm); [own.halo.uniforms.col.value, own.rim.emissive, st.lights.led.color].forEach(q => q.lerp(c, k));
}

const ROOM = { key: 'vanity', orbit: [-0.9, 0.9, 0.75, 1.62, 0.7, 3.4], box: [[0.12, 3.18], [0.35, 2.53], [0.3, 3.68]], prep: kit => VANITY.vanityPrep(kit), build: kit => VANITY.vanityRoom(kit) };
export default {
  lights: ['niche', 'pend', 'led'], layout, build, pose, looks, room: () => ROOM,
  defaults: { finish: 'black', t: 0.005, tone: 'silver', temp: 'warm', frame: 'none' },
  before(st) { if (st.mir?.grp.visible) { st.product.visible = false; st.cache.reflect.draw(st.renderer, st.scene, st.camera); st.product.visible = true; } },
  resize(st) { const k = st.low ? 0.75 : 1, q = v => Math.min(2048, Math.max(256, Math.round(v * k))); st.cache.reflect?.target.setSize(q(st.canvas.width), q(st.canvas.height)); },
};
