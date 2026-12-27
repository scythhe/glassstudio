/* GLASS STUDIO — real-time 3D studio of the builder (Three.js, ES module).
   The engine knows no product by name: a product module says what to build for the current choices and in which
   room, so a page downloads only the parts of its own product.
     product-*.js    panes, fittings, doors, camera views and dimension lines for the choices made
     scene-*.js      the rooms; room-kit.js and props-*.js what they are furnished with
     hardware3d.js   hinges, handles, rails and fixings
     materials3d.js  colours, textures, materials, reflections
     glass3d.js      panes and their effects; post3d.js glow and tone mapping
   A product module exports { lights, defaults, room(d), layout(d, info) } and, where it needs them,
   { fluted, hw, load(d), build, pose, looks, before, resize } (each of the last five gets the studio). */
import * as THREE from 'three';
import { Post } from './post3d.js';
import { GLASS_LOOKS, FINISH_LOOKS, makeMats, shadowMat, fluteNormal, interiorEnv, boxAt, rng } from './materials3d.js';
import { paneGeo, paneFx, fxTexture } from './glass3d.js';

const PI = Math.PI, P2 = PI / 2, CYAN = '#a8dfe2', EXPOSURE = 0.95, DIM = 0.35;      // DIM = how dark the picture gets while the place changes
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
const easeOut = k => 1 - Math.pow(1 - k, 3);
const popOut = k => 1 + 2.3 * Math.pow(k - 1, 3) + 1.3 * Math.pow(k - 1, 2);      // settles with a tiny overshoot
const breathe = () => new Promise(ok => setTimeout(ok));                          // let the page react between two steps of work
/* how far a span a..b has to move to lie within -m..m */
const slip = (a, b, m) => a < -m && b > m ? (a + b) / 2 : b > m ? Math.min(b - m, a + m) : a < -m ? Math.max(a + m, b - m) : 0;
/* critically damped spring: starts and stops softly from any speed. Returns [value, speed] */
function glide(cur, goal, v, T, dt) {
  const w = 2 / T, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), c = cur - goal, q = (v + w * c) * dt;
  return [goal + (c + q) * e, (v - w * q) * e];
}
const M4 = new THREE.Matrix4(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), ZZ = new THREE.Vector3(0, 0, 1), COL = new THREE.Color();

const TAGS = ['mount', 'handle', 'track', 'profile', 'rail'];                      // groups of fittings that appear and light up together
const PROGRESS = { glassP: 1.15, hwP: 1.3, ledP: 1.7, steamP: 1.1, clearP: 0.8 };  // units per second
const SIZES = ['w', 'h', 'l', 't'];
const LIGHT_KEYS = ['intensity', 'distance', 'angle', 'penumbra', 'decay'];

/* the work sheet a product module fills in (metres, y up). A pane runs along its local x; leaf = index of the
   door a part belongs to, its place is always given for the CLOSED door. Fittings: see hardware3d.js */
export function sheet(y0 = 0) {
  const L = { glass: [], hw: [], extra: [], doors: [], views: {}, spot: {}, main: 0 };
  L.pane = (w, h, cx, cz, ry = 0, yb = y0, leaf = -1) => L.glass.push({ w, h, cx, cz, ry, yb, leaf }) - 1;
  /* a fitting: name of its factory, the arguments, position; o = { r: [x, y, z], leaf, part, tag, fresh, spin } */
  L.fit = (g, a, p, o) => { L.hw.push({ g, a, p, ...o }); };
  /* a plain profile of any length */
  L.box = (s, p, o) => { L.hw.push({ g: 'box', s, p, ...o }); };
  /* one-sided pull for sliding panes: a bar outside, flush caps inside so the pane can pass the fixed glass */
  L.slidePull = (x, y, z, t, leaf, len = 0.34) => {
    const o = { leaf, tag: 'handle' }; L.fit('rod', [0.011, len, 'y'], [x, y, z + t / 2 + 0.035], o);
    [-1, 1].forEach(s => { L.fit('rod', [0.0065, 0.036, 'z'], [x, y + s * (len / 2 - 0.045), z + t / 2 + 0.018], o); L.fit('rod', [0.012, 0.0036, 'z'], [x, y + s * (len / 2 - 0.045), z - t / 2 - 0.0018], o); });
  };
  return L;
}

export class Studio {
  constructor(canvas, product, { thumb = false } = {}) {
    this.canvas = canvas; this.P = product; this.thumb = thumb;
    const low = this.low = !thumb && matchMedia('(max-width: 760px), (max-height: 500px)').matches;      // phones, held either way: no glow, fewer pixels
    this.calm = thumb || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: thumb, powerPreference: 'high-performance' });
    r.setPixelRatio(thumb ? 1 : Math.min(devicePixelRatio || 1, low ? 1.5 : 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.debug.checkShaderErrors = false;      // reading the error log would stall the page
    this.aniso = Math.min(8, r.capabilities.getMaxAnisotropy());
    this.post = new Post(r, !low); this.post.exposure = EXPOSURE;
    const s = this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.05, 200);
    this.cache = {}; this.envs = {}; this.rooms = new Map(); this.prepared = new Set(); this.geos = new Map(); this.buildNo = 0;
    this.doors = []; this.panes = []; this.fits = [];
    this.pop = Object.fromEntries([...TAGS, 'leaf'].map(k => [k, 1]));
    this._materials(); this._lights(); canvas.addEventListener('webglcontextrestored', () => this._restore());
    s.add(this.span = new THREE.Group(), this.product = new THREE.Group());

    // target = what the customer chose, disp = what is on screen right now
    this.target = { w: 1, h: 2, l: 0.9, t: 0.008, glassP: 0, hwP: 0, ledP: 0, steamP: 0, clearP: 0, flute: 0, lam: false, look: 'clear', finish: 'chrome', door: 'none', rail: 'none', ...product.defaults };
    this.disp = { ...this.target };
    this.cam = [0, 1, 0, 0.5, 1.3, 1]; this.camV = [0, 0, 0, 0, 0, 0];               // target x y z, azimuth, polar angle, ln distance
    this.part = 'all'; this.user = null;                                            // user: where the visitor turned the view to, until the next focus()
    this.onFrame = this.onDoor = this.onOrbit = this.onBusy = null;
    this._look = 0; this._draw = 0;
    if (!thumb) this._input();
  }

  /* ---------------- setup ---------------- */
  _materials() {
    const m = this.mats = makeMats({ aniso: this.aniso, low: this.low }), basic = o => new THREE.MeshBasicMaterial({ color: '#000', blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, ...o });
    this.glassMat = new THREE.MeshPhysicalMaterial({
      transmission: 1, roughness: 0, metalness: 0, ior: 1.52, thickness: 0.008, attenuationColor: new THREE.Color('#cfe9e2'), attenuationDistance: 0.45,
      envMapIntensity: 2.05, normalMap: this.P.fluted ? fluteNormal() : null, normalScale: new THREE.Vector2(0, 0),
    });
    // a pane never turns into a white sheet: bright reflections are toned down, lamps leave only a faint glint
    this.glassMat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 r = reflectedLight.indirectSpecular; reflectedLight.indirectSpecular = r / (1. + 4. * max(r.r, max(r.g, r.b))); reflectedLight.directSpecular *= .12; }`); };
    this.edgeMat = new THREE.MeshStandardMaterial({ color: GLASS_LOOKS.clear.edge, roughness: 0.34, envMapIntensity: 0.8 });
    this.filmMat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
    // hairlines add light instead of being transparent: transparent objects vanish behind glass
    const line = () => new THREE.LineBasicMaterial({ blending: THREE.AdditiveBlending, depthWrite: false });
    this.lineMat = line(); this.leafLine = line(); this.ghostLine = line(); this.hintMat = basic(); this.ghostFill = basic();
    this.contactMat = shadowMat('line', 0.5);
    this.metals = Object.fromEntries(TAGS.map(k => [k, new THREE.MeshStandardMaterial({ color: '#f3f4f6', metalness: 1, roughness: 0.06, envMapIntensity: 1.4 })]));
    this.shiny = [this.glassMat, this.edgeMat, ...Object.values(this.metals)];       // materials with their own reflection strength
    this.fxMat = paneFx(); this.dark = m.rubber;
  }
  /* one fixed pool per product: adding or removing a light later would recompile every shader */
  _lights() {
    const L = this.lights = {}, n = this.low ? 1024 : 2048, point = () => new THREE.PointLight('#ffcf98', 0, 4, 2);
    const make = {
      hemi: () => new THREE.HemisphereLight('#fff3e6', '#2b2723', 0),
      key: () => { const l = new THREE.SpotLight('#ffe6c9', 0, 8, 0.8, 0.8, 2); l.castShadow = true; l.shadow.mapSize.set(n, n); Object.assign(l.shadow, { autoUpdate: false, bias: -0.0004, normalBias: 0.02, radius: 4 }); return l; },      // the only one with a shadow
      fill: () => new THREE.SpotLight('#ffeedd', 0, 9, 0.95, 0.9, 2),
      sconces: () => [point(), point()],
    };
    ['hemi', 'key', 'fill', ...this.P.lights].forEach(k => { L[k] = (make[k] || point)(); });
    this.pool = Object.values(L).flat(); this.pool.forEach(l => { this.scene.add(l); if (l.target) this.scene.add(l.target); });
    this.lightsOff = this._lighting();
  }
  /* remember (no argument) or restore the light and sky of a room */
  _lighting(o) {
    const s = this.scene;
    if (!o) return { pool: this.pool.map(l => ({ c: l.color.clone(), g: l.groundColor?.clone(), p: l.position.clone(), t: l.target?.position.clone(), v: LIGHT_KEYS.map(k => l[k]) })), bg: s.background, fog: s.fog, env: s.environment, k: s.environmentIntensity };
    this.pool.forEach((l, i) => {
      const a = o.pool[i]; l.color.copy(a.c); l.position.copy(a.p); if (a.g) l.groundColor.copy(a.g); if (a.t) l.target.position.copy(a.t);
      LIGHT_KEYS.forEach((k, j) => { if (a.v[j] !== undefined) l[k] = a.v[j]; });
    });
    s.background = o.bg; s.fog = o.fog; s.environment = o.env; s.environmentIntensity = o.k;
  }
  /* what glass and metal reflect. The blur shader of the generator takes a quarter of a second to compile, so it is
     started ahead and used when the graphics driver is done with it (private three.js calls: the version is pinned) */
  _env(name, make) { return this.envs[name] ? null : (this._envJobs ??= {})[name] ??= this._makeEnv(name, make).finally(() => { delete this._envJobs[name]; }); }
  async _makeEnv(name, make = interiorEnv) {
    const r = this.renderer, pm = new THREE.PMREMGenerator(r), src = make(), cam = new THREE.PerspectiveCamera(90, 1, 0.1, 400);
    pm._setSize(256); const spare = pm._allocateTargets(), jobs = [];
    [[new THREE.Mesh(pm._lodPlanes[0], pm._blurMaterial), new THREE.OrthographicCamera()], [src, cam]].forEach(([o, c]) => { r.setRenderTarget(spare); jobs.push(r.compileAsync(o, c)); r.setRenderTarget(null); });
    await this._settled(jobs); await this._drained(); spare.dispose();
    this.envs[name] = pm.fromScene(src, name === 'dusk' ? 0.03 : 0.015, 0.1, 400).texture;
    src.traverse(o => { o.geometry?.dispose(); [o.material].flat().forEach(m => m?.dispose()); }); pm.dispose();
  }
  /* phones take the graphics card away from pages in the background: three.js brings everything back except the reflections */
  async _restore() {
    this.envs = {};
    for (const { R, light } of this.rooms.values()) { await this._env(R.env || 'indoor', R.sky); light.env = this.envs[R.env || 'indoor']; }
    if (this.room) { const e = this.scene.environment = this.room.light.env; this.shiny.forEach(m => { m.envMap = e; }); this._pose(); this._draw = 2; }
  }
  /* what the room modules build with */
  _kit(g) {
    return {
      g, thumb: this.thumb, low: this.low, mats: this.mats, lights: this.lights, scene: this.scene, aniso: this.aniso,
      add(geo, mat, cast = true, receive = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; g.add(m); return m; },
      own: (key, make) => this.cache[key] ??= make(),
    };
  }
  _free(g) { g.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); }); g.clear(); }

  /* ---------------- opening a room without freezing the page ---------------- */
  /* modules, textures and reflections of the room for these choices, one small step at a time */
  async _ready(d, pause = breathe) {
    await this.P.load?.(d);
    const R = this.P.room(d); if (this.rooms.has(R.key)) return;
    const env = this._env(R.env || 'indoor', R.sky), steps = !this.prepared.has(R.key) && R.prep?.(this._kit(new THREE.Group()));
    if (steps) while (!steps.next().done) await pause();
    this.prepared.add(R.key); await env;
  }
  /* shaders that never report back (the graphics card was taken away meanwhile) must not hold up the page */
  _settled(jobs) { return Promise.race([Promise.all(jobs), new Promise(ok => setTimeout(ok, 8000))]); }
  /* wait, without blocking the page, until the graphics driver has worked off everything it was given */
  _drained() {
    const gl = this.renderer.getContext(), s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t = performance.now(); gl.flush(); if (!s) return breathe();
    return new Promise(ok => { const look = () => { if (gl.clientWaitSync(s, 0, 0) === gl.TIMEOUT_EXPIRED && performance.now() - t < 5000) setTimeout(look, 8); else { gl.deleteSync(s); ok(); } }; setTimeout(look, 8); });
  }
  /* compile shaders and upload textures a few at a time and wait until the graphics driver has finished them */
  async _compile(hidden = false) {
    const r = this.renderer, seen = this._seen ??= new Set(), todo = [], jobs = []; let t = performance.now();
    this.scene.updateMatrixWorld();
    this.scene[hidden ? 'traverse' : 'traverseVisible'](o => { [o.material].flat().forEach(m => { const k = m && m.uuid + (o.isInstancedMesh ? 'i' : ''); if (k && !seen.has(k)) { seen.add(k); todo.push(o); } }); });
    if (hidden) todo.push(new THREE.Mesh(new THREE.PlaneGeometry(), this.fxMat));
    else jobs.push(...this.post.compile());
    // three.js draws shadows with a material of its own: the same one made here puts its shader into the shared store
    todo.slice().forEach(({ castShadow, material: m, geometry, isInstancedMesh }) => {
      if (!castShadow || !m.isMeshStandardMaterial) return;
      const { map, alphaMap, alphaTest } = m, k = [!!map, !!alphaMap, alphaTest > 0, m.side, isInstancedMesh].join(); if (seen.has(k)) return; seen.add(k);
      const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaMap, alphaTest, side: [THREE.BackSide, THREE.FrontSide, THREE.DoubleSide][m.side] });
      todo.push(isInstancedMesh ? new THREE.InstancedMesh(geometry, d, 1) : new THREE.Mesh(geometry, d));
    });
    for (const o of todo) {
      const kids = o.children, fog = this.scene.fog; o.children = []; if (o.material.isMeshDepthMaterial) this.scene.fog = null;      // this object only
      r.setRenderTarget(this.post.main); jobs.push(r.compileAsync(o, this.camera, this.scene)); r.setRenderTarget(null); o.children = kids; this.scene.fog = fog;
      for (const k in o.material) { const x = o.material[k]; if (x?.isTexture && !x.isRenderTargetTexture && !seen.has(x)) { seen.add(x); r.initTexture(x); } }
      if (performance.now() - t > 12) { await breathe(); t = performance.now(); }
    }
    await this._settled(jobs); await this._drained();
  }
  /* first picture of a type; state = choices made so far, sizes in metres */
  async open(type, state = {}) {
    Object.assign(this.target, { type }, state); await this._ready(this.target); this._fit();
    Object.assign(this.disp, this.target); this._looks(1); this._build(); this.focus('all', true);
    await this._compile(); this._pose(); this._render(); await this._drained(); this._t = 0;
  }
  start() { this.resize(); this.renderer.setAnimationLoop(t => this.tick(t)); setTimeout(() => this._compile(true), 600); }
  stop() { this.renderer.setAnimationLoop(null); }
  /* get another room ready while nothing else happens (the terrace while the visitor looks at the stairs) */
  prepare(state) { const idle = window.requestIdleCallback; return this._ready({ ...this.target, ...state }, idle ? () => new Promise(ok => idle(ok, { timeout: 1500 })) : () => new Promise(ok => setTimeout(ok, 60))); }
  dispose() { this.stop(); this.post.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); }

  _enter(L) {
    const d = this.disp, R = this.R = this.P.room(d); this.box = (R.at?.(d) || R).box; this.orbit = (R.at?.(d) || R).orbit;
    if (this.room?.key === R.key) return false;
    if (this.room) this.room.g.visible = false;
    let r = this.rooms.get(R.key);
    if (r) this._lighting(r.light);
    else {
      const g = new THREE.Group(); this.scene.add(g);
      this._lighting({ ...this.lightsOff, bg: new THREE.Color('#121110'), fog: null, env: this.envs[R.env || 'indoor'], k: 0.5 });
      const parts = R.build(this._kit(g), L) || {}; g.traverse(o => { o.updateMatrix(); o.matrixAutoUpdate = false; });
      this.rooms.set(R.key, r = { key: R.key, R, g, parts, light: this._lighting() });
    }
    r.g.visible = true; this.room = r;
    this.shiny.forEach(m => { m.envMap = this.scene.environment; });                 // own map: envMapIntensity counts only then
    return true;
  }

  /* ---------------- building the product ---------------- */
  _fitting(h) {
    const HW = this.P.hw, box = h.g === 'box', key = box ? `box|${h.s.map(v => Math.round(v * 2000)).join()}` : `${h.g}|${JSON.stringify(h.a)}`;
    let e = this.geos.get(key);
    if (!e) this.geos.set(key, e = { out: box ? HW.bar(...h.s) : HW[h.g](...h.a), fresh: h.fresh || box });
    e.used = this.buildNo;
    const q = h.part ? e.out[h.part] : e.out;
    q.metal.userData.keep = true; if (q.dark) q.dark.userData.keep = true;
    return [key + (h.part || ''), q];
  }
  _sweepFittings() {
    const drop = this.geos.size > 48;
    this.geos.forEach((e, k) => {
      if (e.used === this.buildNo || !(e.fresh || drop)) return;
      Object.values(e.out).forEach(q => { if (q?.isBufferGeometry) q.dispose(); else if (q) { q.metal.dispose(); q.dark?.dispose(); } });
      this.geos.delete(k);
    });
  }
  _build() {
    const d = this.disp, T = this.target, g = this.product, L = this.layout = this.P.layout({ ...d, tt: T.t }, { thumb: this.thumb, aspect: this.camera.aspect });
    const moved = this._enter(L), R = this.R, span = R.span && L.span ? JSON.stringify(L.span) : '';
    if (L.keyAt) { const k = this.lights.key; k.position.x = k.target.position.x = L.keyAt; }                       // the lamp hangs over the middle of the partition
    if (moved || span !== this.spanKey) { this._free(this.span); if (span) { R.span(this._kit(this.span), L.span); this.room.g.traverse(o => o.updateMatrix()); } this.spanKey = span; }      // the room itself may move a part of it along
    this._free(g); this.buildNo++; this.shards = null;

    // door leaves: everything on a leaf is placed for the closed door, the leaf group moves it
    const old = this.doors;
    this.doors = L.doors.map((D, i) => {
      const o = old.length === L.doors.length && old[i].kind === D.kind ? old[i] : null, leaf = new THREE.Group(), inner = new THREE.Group();
      leaf.add(inner); g.add(leaf);
      if (D.kind === 'swing') { leaf.position.set(D.x, 0, D.z); inner.position.set(-D.x, 0, -D.z); }
      return { ...D, leaf, inner, p: o ? o.p : 0, v: o ? o.v : 0, goal: o ? o.goal : 0, seen: o ? o.goal : 0 };   // seen: opening the camera frames
    });
    const into = i => i >= 0 ? this.doors[i].inner : g;
    const mesh = this._mesh = (geo, mat, cast = false, receive = false) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; return m; };

    this.floorProfile = null;
    L.extra.forEach(e => { const m = mesh(boxAt(...e.b), this.mats[e.mat], true, true); g.add(m); if (e.floor) this.floorProfile = m; });

    this.panes = L.glass.map((p, i) => {
      const pts = p.shape || [[-p.w / 2, 0], [p.w / 2, 0], [p.w / 2, p.h], [-p.w / 2, p.h]], q = paneGeo(pts, d.t), o = new THREE.Group(), to = into(p.leaf);
      if (p.shape) o.position.set(p.ox, p.oy, p.oz); else o.position.set(p.cx, p.yb, p.cz);
      o.rotation.y = p.ry;
      const glass = mesh(q.faces, this.glassMat), lines = new THREE.LineSegments(q.lines, p.leaf >= 0 ? this.leafLine : this.lineMat);
      lines.renderOrder = 3; o.add(glass, mesh(q.ring, this.edgeMat), lines);
      if (d.lam) o.add(mesh(q.film, this.filmMat)); else q.film.dispose();
      to.add(o);
      const pane = { o, glass, i, w: p.w, h: p.h, leaf: p.leaf, main: i === L.main, sloped: !!p.shape };
      if (!p.shape && Math.abs(p.yb - 0.02) < 0.03) {
        const c = mesh(new THREE.PlaneGeometry(p.w + 0.05, 0.15), this.contactMat);
        c.rotation.order = 'YXZ'; c.rotation.set(-P2, p.ry, 0); c.position.set(p.cx, 0.0035, p.cz); c.renderOrder = 1; to.add(c);
      }
      if (d.glassP < 1 || T.glassP < 1) {                                          // blueprint of the pane until the glass is chosen
        const f = pane.ghost = new THREE.Group(), line = new THREE.LineSegments(q.lines, this.ghostLine), fill = mesh(q.faces, this.ghostFill);
        f.position.copy(o.position); f.rotation.copy(o.rotation); line.renderOrder = fill.renderOrder = 3; f.add(line, fill); to.add(f);
      }
      if (p.leaf >= 0) {                                                            // invisible, slightly thicker body to grab the door by
        const D = this.doors[p.leaf], hit = mesh(new THREE.BoxGeometry(p.w + 0.05, p.h, 0.09), this.dark);
        hit.position.set(p.cx, p.yb + p.h / 2, p.cz); hit.rotation.y = p.ry; hit.visible = false; to.add(hit); D.hit = hit; D.w = p.w; D.y0 = p.yb;
      }
      return pane;
    });

    // identical fittings on the same leaf are drawn together
    const sets = new Map(); this.fits = [];
    L.hw.forEach((h, i) => {
      const leaf = h.leaf ?? -1, tag = h.tag || 'mount', [key, q] = this._fitting(h), id = `${leaf}|${tag}|${key}`;
      if (!sets.has(id)) sets.set(id, { q, leaf, tag, list: [] });
      sets.get(id).list.push({ h, order: L.hw.length > 1 ? i / (L.hw.length - 1) : 0 });
    });
    sets.forEach(({ q, leaf, tag, list }) => {
      const make = (geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, list.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; into(leaf).add(m); return m; };
      const ms = [make(q.metal, this.metals[tag])]; if (q.dark) ms.push(make(q.dark, this.dark));
      list.forEach(({ h, order }, i) => this.fits.push({ ms, i, tag, order, grow: !!h.fresh, spin: h.spin || 0, leaf, k: -1, p: new THREE.Vector3(...h.p), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(...(h.r || [0, 0, 0]))) }));
    });
    this._sweepFittings();
    this.P.build?.(this, L); this._hints(); if (this.fx) this._fxMeshes(); this._pose();
    if (this._told !== this.doors.length) { this._told = this.doors.length; this.onDoor?.(); }      // there is a door now, another one or none
  }

  /* floor plan of the door's movement, shown while the door is the topic */
  _hints() {
    this.hints = this.doors.map(D => {
      const pos = [], quad = (a, b, c, e) => pos.push(...a, ...b, ...c, ...a, ...c, ...e), y = 0.005, w = 0.005;
      if (D.kind === 'swing') {
        const dx = D.tip[0] - D.x, dz = D.tip[2] - D.z, r = Math.hypot(dx, dz), a0 = Math.atan2(-dz, dx), at = (k, q) => { const a = a0 + D.sign * D.max * k; return [D.x + Math.cos(a) * q, y, D.z - Math.sin(a) * q]; };
        for (let i = 0; i < 44; i += 2) quad(at(i / 44, r - w), at(i / 44, r + w), at((i + 1) / 44, r + w), at((i + 1) / 44, r - w));
        for (let i = 0; i < 16; i += 2) { const e = 0.004 / r, q0 = r * i / 16, q1 = r * (i + 1) / 16; quad(at(1 - e, q0), at(1 - e, q1), at(1 + e, q1), at(1 + e, q0)); }
      } else {
        const s = Math.sign(D.dx), x0 = D.tip[0], x1 = x0 + D.dx, z = D.tip[2] + 0.12, n = Math.round(Math.abs(D.dx) / 0.05);
        for (let i = 0; i < n; i += 2) quad([x0 + s * i * 0.05, y, z - w], [x0 + s * (i + 1) * 0.05, y, z - w], [x0 + s * (i + 1) * 0.05, y, z + w], [x0 + s * i * 0.05, y, z + w]);
        pos.push(x1 + s * 0.05, y, z, x1 - s * 0.03, y, z - 0.04, x1 - s * 0.03, y, z + 0.04);
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const m = this._mesh(geo, this.hintMat); m.renderOrder = 2; m.frustumCulled = false; this.product.add(m); return m;
    });
  }

  /* everything that moves: doors, glass rising, fittings popping in, light, steam */
  _pose() {
    const d = this.disp, n = this.panes.length;
    this.doors.forEach(D => { if (D.kind === 'swing') D.leaf.rotation.y = D.sign * D.max * D.p; else D.leaf.position.x = D.dx * D.p; });
    this.panes.forEach((q, i) => {
      const k = easeOut(clamp(Math.min(d.glassP, q.leaf >= 0 ? this.pop.leaf : 1) * 1.5 - 0.5 * i / n, 0, 1));
      q.o.visible = k > 0.002; q.o.scale.y = Math.max(k, 0.002); if (q.ghost) q.ghost.visible = d.glassP < 1;
    });
    this.ghostLine.color.set(CYAN).multiplyScalar(0.75 * (1 - d.glassP)); this.ghostFill.color.set(CYAN).multiplyScalar(0.022 * (1 - d.glassP));
    this.contactMat.userData.k.value = 0.5 * d.glassP;
    this.fits.forEach(f => {
      const k = clamp(Math.min(d.hwP, this.pop[f.tag], f.leaf >= 0 ? this.pop.leaf : 1) * 1.5 - 0.5 * f.order, 0, 1), D = f.spin ? this.doors[f.leaf] : null;
      if (k === f.k && !D) return;
      f.k = k; const s = Math.max(f.grow ? easeOut(k) : popOut(k), 1e-4), yz = f.grow ? (k > 0 ? 1 : 1e-4) : s;       // long profiles grow along their length
      V1.copy(f.p); if (!f.grow) V1.y += (1 - k) * 0.05;
      Q1.copy(f.q); if (D) Q1.multiply(Q2.setFromAxisAngle(ZZ, -D.dx * D.p / f.spin));
      M4.compose(V1, Q1, V2.set(s, yz, yz)); f.ms.forEach(m => { m.setMatrixAt(f.i, M4); m.instanceMatrix.needsUpdate = true; });
    });
    if (this.floorProfile) this.floorProfile.visible = this.target.hwP < 0.5 && d.glassP > 0.5;
    this.P.pose?.(this, easeOut);
    this.pool.forEach(l => { if (l.shadow) l.shadow.needsUpdate = l.intensity > 0 || !l.shadow.map; });
  }

  /* ---------------- looks ---------------- */
  _looks(k) {
    const T = this.target, G = GLASS_LOOKS[T.look] || GLASS_LOOKS.clear, m = this.glassMat, c = COL;
    // fluted glass bends what lies behind it: give the refraction more depth and keep the tint unchanged
    const flute = this._flute = lerp(this._flute || 0, T.flute ? 1 : 0, k), t = Math.min(this.disp.t, 0.012), deep = lerp(t, 0.055, flute);
    this._dist = Math.exp(lerp(Math.log(this._dist || G.dist), Math.log(G.dist), k));
    m.color.lerp(c.set(G.color), k); m.attenuationColor.lerp(c.set(G.att), k);
    m.thickness = deep; m.attenuationDistance = this._dist * deep / t;
    m.roughness = lerp(m.roughness, Math.max(G.rough, flute * 0.05), k); m.transmission = lerp(m.transmission, G.trans, k);
    m.normalScale.setScalar(flute * 0.55); m.envMapIntensity = lerp(2.05, 0.2, flute);                              // every rib would mirror every lamp as a dot
    // the cut edge glows softly by itself and takes little direct light, so it reads the same in every room
    const edge = (this._edge ??= new THREE.Color(G.edge)).lerp(c.set(G.edge), k);
    this.edgeMat.color.copy(edge).multiplyScalar(0.34); this.edgeMat.emissive.copy(edge).multiplyScalar(0.2);
    this.lineMat.color.copy(edge).multiplyScalar(this.thumb ? 0.6 : 0.34); this.leafLine.color.copy(this.lineMat.color).multiplyScalar(1 + 2.2 * (this._hot || 0));
    const F = FINISH_LOOKS[T.finish] || FINISH_LOOKS.chrome;
    Object.values(this.metals).forEach(h => { h.color.lerp(c.set(F.color), k); h.metalness = lerp(h.metalness, F.metal, k); h.roughness = lerp(h.roughness, F.rough, k); });
    this.P.looks?.(this, k);
  }
  _glow() {                                                                          // pulse on what just changed, soft light on the handle under the pointer
    const p = this.pulse, k = p ? Math.sin(PI * clamp(p.t, 0, 1)) : 0;
    TAGS.forEach(tag => { const e = Math.max(p && (p.tag === tag || p.tag === 'all') ? k * 0.5 : 0, tag === 'handle' ? (this._hot || 0) * 0.3 : 0); this.metals[tag].emissive.set(CYAN).multiplyScalar(e); });
    this.edgeMat.emissiveIntensity = 1 + (p && p.tag === 'edge' ? k * 6 : 0);
  }

  /* ---------------- choices ---------------- */
  /* partial update: numbers glide, parts appear, a change of place goes through a short blackout */
  set(p) {
    const T = this.target, D = this.disp, was = { ...T }; Object.assign(T, p);
    const ch = k => k in p && was[k] !== T[k];
    if (ch('placement') || ch('side')) this._cutTo();
    ['door', 'rail', 'frame', 'lam'].forEach(k => { if (ch(k)) { D[k] = T[k]; this.dirty = true; } });
    if (ch('door')) { ['leaf', 'handle', 'track', 'mount'].forEach(k => { this.pop[k] = 0; }); this.doors = []; this._told = -1; this._peek = 0; this._used = false; }
    if (ch('rail') && T.rail !== 'none') this.pop.rail = 0;
    if (ch('glassP')) this.dirty = true;
    this._draw = 2; this._look = 1.1;
  }
  /* jump to the final state without animation */
  snap() {
    Object.assign(this.disp, this.target); Object.keys(this.pop).forEach(k => { this.pop[k] = 1; });
    this._looks(1); this._look = 0; this._build(); this.dirty = false; this._draw = 2;
  }
  /* light up a group of fittings, 'edge', or run a sheen over the glass */
  flash(tag) { if (tag === 'glass') this._fx(0, 1.05); else this.pulse = { tag, t: 0 }; }
  /* show how a glass type behaves when it breaks; the pane is whole again a moment later */
  demoGlass(type) { if (type === 'laminated') this._fx(1, 3.2); else this._fx(2, 2.8); }
  hint(on) { this._hintGoal = on ? 1 : 0; }

  _fx(mode, dur) {
    if (!this.panes.length || this.target.glassP < 1) return;
    this._sweepShards(); fxTexture(this.fxMat, mode); this.fx = { mode, dur, t: 0 }; this._fxMeshes(); this._draw = 2;
  }
  _fxMeshes() {
    this.fxList?.forEach(m => m.removeFromParent()); this.fxList = [];
    const { mode } = this.fx, u = this.fxMat.uniforms; u.mode.value = mode;
    this.panes.forEach(q => {
      if (mode && !q.main) return;
      if (q.main) { u.h.value = q.h; u.c.value.set(q.w * (q.sloped ? 0.5 : 0.1), q.h * (q.sloped ? 0.52 : 0.6)); }
      const m = new THREE.Mesh(q.glass.geometry, this.fxMat); m.renderOrder = 5; q.o.add(m); this.fxList.push(m);
      if (mode === 2 && !this.shards && !this.calm) this._shards(q);
    });
  }
  /* tempered glass: small blunt cubes drop from the impact and settle on the floor */
  _shards(q) {
    const n = 70, r = rng(17), mat = this.cache.shard ??= new THREE.MeshStandardMaterial({ color: '#c9ebe2', emissive: '#9fd8ca', emissiveIntensity: 0.18, roughness: 0.12 });
    const geo = this.cache.shardGeo ??= new THREE.BoxGeometry(1, 1, 1); geo.userData.keep = true;
    const m = new THREE.InstancedMesh(geo, mat, n), c = this.fxMat.uniforms.c.value, floor = q.leaf >= 0 && this.doors[q.leaf].y0 > 0.1 ? 0.56 : 0;
    m.frustumCulled = false; q.o.parent.add(m); q.o.updateMatrix();
    const list = Array.from({ length: n }, () => {
      const a = r() * 6.28, d = Math.sqrt(r()) * 0.42, p = new THREE.Vector3(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, 0.012).applyMatrix4(q.o.matrix);
      const v = new THREE.Vector3(0, 0, 1).applyQuaternion(q.o.quaternion).multiplyScalar(0.1 + r() * 0.5); v.set(v.x + (r() - 0.5) * 0.35, 0.25 * r(), v.z + (r() - 0.5) * 0.2);
      return { p, v, s: 0.006 + r() * 0.008, e: new THREE.Euler(r() * 6, r() * 6, r() * 6), w: [(r() - 0.5) * 16, (r() - 0.5) * 16], wait: 0.12 + d * 0.5 + r() * 0.25, floor };
    });
    this.shards = { m, list };
  }
  _sweepShards() { const S = this.shards; this.shards = null; if (S) { S.m.removeFromParent(); S.m.dispose(); } }
  _shardStep(dt, t, dur) {
    const S = this.shards; if (!S) return;
    S.list.forEach((s, i) => {
      if (t > s.wait) {
        s.v.y -= 9.8 * dt; s.p.addScaledVector(s.v, dt); s.e.x += s.w[0] * dt; s.e.y += s.w[1] * dt;
        const y = s.floor + s.s * 0.5; if (s.p.y < y) { s.p.y = y; s.v.y = Math.abs(s.v.y) > 0.6 ? -s.v.y * 0.28 : 0; s.v.x *= 0.45; s.v.z *= 0.45; s.w = [0, 0]; s.e.x = s.e.z = 0; }
      }
      const k = t < s.wait * 0.6 ? 0 : clamp((dur - t) / 0.5, 0, 1);
      S.m.setMatrixAt(i, M4.compose(s.p, Q1.setFromEuler(s.e), V2.setScalar(Math.max(s.s * k, 1e-5))));
    });
    S.m.instanceMatrix.needsUpdate = true;
  }

  /* another room, or the other side of it: the picture is dimmed and stays until the new one can take its place.
     Files that do not arrive are asked for again; the questions and the price do not need them */
  _cutTo() {
    const was = this._cut, c = was && !was.job ? was : this._cut = { k: was ? was.k : 1 };       // not swapped yet: the newest choice counts
    if (was?.job && !was.done) { c.wait = true; was.job.finally(() => { c.wait = false; }); }     // one after the other
    clearTimeout(this._late); this._late = setTimeout(() => this.onBusy?.(true), 300);
    const get = () => { const id = c.load = this._ready({ ...this.target }); id.then(() => { c.here ||= c.load === id; }, e => { console.warn('room not available', e); setTimeout(() => { if (c.load === id) get(); }, 3000); }); };
    c.here = false; get();
  }
  async _swap(c) {
    const T = this.target, D = this.disp, to = { ...T };
    try { await this._ready(to); SIZES.concat('placement', 'side').forEach(k => { D[k] = to[k]; }); } catch (e) { console.warn('room not available', e); Object.assign(T, { placement: D.placement, side: D.side }); }
    const part = this.part; this._build(); this.dirty = false; this.focus(this.layout.views[part] ? part : 'all', true); await this._compile(); this._pose(); this._render(); await this._drained();
    c.done = true; if (this._cut === c) { clearTimeout(this._late); this.onBusy?.(false); }
  }

  /* ---------------- doors ---------------- */
  hasDoor() { return this.doors.length > 0; }
  isOpen() { return this.doors.some(D => D.goal > 0.08); }
  /* open fraction for one door (i) or all of them */
  setDoor(p, i = -1) {
    this.doors.forEach((D, j) => { if (i < 0 || i === j) { D.goal = p; if (this.calm) { D.p = p; D.v = 0; this._draw = 2; this._posed = true; } } });
    this._peek = 0; this.onDoor?.();
  }
  toggleDoor(i = -1) { const open = i < 0 ? this.isOpen() : this.doors[i]?.goal > 0.5; this._used = true; this.setDoor(open ? 0 : 1, i); }
  /* open once and close again, so it is clear that the door can be used; not needed once the visitor has used it */
  peek(p = 0.72) { if (!this.doors.length || this.grab || this._used || this.isOpen()) return; this.setDoor(this.calm ? 0.45 : p); this._peek = this.calm ? 0 : 1; }
  /* where a point of the closed door is when the door stands at p, and the other way round */
  _doorPoint(D, p, a, out = new THREE.Vector3(), way = 1) {
    if (D.kind === 'slide') return out.set(a[0] + way * D.dx * p, a[1], a[2]);
    const f = way * D.sign * D.max * p, c = Math.cos(f), s = Math.sin(f), x = a[0] - D.x, z = a[2] - D.z;
    return out.set(D.x + x * c + z * s, a[1], D.z - x * s + z * c);
  }
  _project(v) { v.project(this.camera); return { x: (v.x * 0.5 + 0.5) * this.canvas.clientWidth, y: (0.5 - v.y * 0.5) * this.canvas.clientHeight, vis: v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 }; }
  /* the opening at which the grabbed point of the door is closest to the pointer */
  _follow(D, local, x, y) {
    const err = p => { const q = this._project(this._doorPoint(D, p, local, V1)); return (q.x - x) ** 2 + (q.y - y) ** 2 + ((p - D.p) * 60) ** 2; };
    let best = 0, e = Infinity;
    for (let i = 0; i <= 40; i++) { const q = err(i / 40); if (q < e) { e = q; best = i / 40; } }
    let a = Math.max(0, best - 0.025), b = Math.min(1, best + 0.025);
    for (let i = 0; i < 14; i++) { const m1 = a + (b - a) / 3, m2 = b - (b - a) / 3; if (err(m1) < err(m2)) b = m2; else a = m1; }
    return (a + b) / 2;
  }
  /* take hold of door i at a point of the screen, move it, let go: used by the canvas and by the handle buttons of the page */
  grabDoor(i, x, y, local) { this.grab = { i, was: this.doors[i].goal, local: local || this.doors[i].grip, log: [] }; this._peek = 0; this._used = true; this.moveDoor(x, y); }
  moveDoor(x, y) {
    const g = this.grab, D = this.doors[g?.i]; if (!D) return;
    D.p = D.goal = this._follow(D, g.local, x, y); D.v = 0; this._posed = true;
    g.log.push([performance.now(), D.p]); if (g.log.length > 6) g.log.shift(); this.onDoor?.();
  }
  undoDoor() { const g = this.grab; this.grab = null; if (g) this.setDoor(g.was, g.i); }                             // it was the start of another gesture
  dropDoor() {                                                                       // a flick carries on, near an end the door closes or opens fully
    const g = this.grab, D = this.doors[g?.i]; this.grab = null; if (!D) return;
    const a = g.log[0], b = g.log[g.log.length - 1], v = b[0] > a[0] && performance.now() - b[0] < 90 ? (b[1] - a[1]) / (b[0] - a[0]) * 1000 : 0;
    this.setDoor(Math.abs(v) > 1.1 ? (v > 0 ? 1 : 0) : D.p < 0.12 ? 0 : D.p > 0.88 ? 1 : D.p, g.i);
  }

  /* ---------------- pointer and keyboard ---------------- */
  _input() {
    const c = this.canvas, ray = new THREE.Raycaster(), q = new THREE.Vector2(), on = (t, f, o) => c.addEventListener(t, f, o), fingers = new Map();
    let act = null;                                                                  // what the pressed pointer is doing: { hit, x, y, moved, log }, from: view before
    const at = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, r.width, r.height]; };
    const pick = e => {
      const [x, y, w, h] = at(e); q.set(x / w * 2 - 1, 1 - y / h * 2); ray.setFromCamera(q, this.camera); let best = null;
      if (this.disp.glassP > 0.9) this.doors.forEach((D, i) => { const h = D.hit && ray.intersectObject(D.hit, false)[0]; if (h && (!best || h.distance < best.distance)) best = { i, distance: h.distance, p: h.point }; });
      return best;
    };
    const cursor = () => { c.style.cursor = act ? 'grabbing' : this.hover ? 'pointer' : ''; };
    const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    addEventListener('pointerdown', e => { if (act && !fingers.has(e.pointerId)) { act.two = true; this.undoDoor(); } }, true);      // a second finger, also one beside the picture
    on('pointerdown', e => {
      if (e.button) return;
      fingers.set(e.pointerId, [e.clientX, e.clientY]); try { c.setPointerCapture(e.pointerId); } catch { /* synthetic events have no pointer to capture */ }
      if (fingers.size > 1) { act = { pinch: spread() }; return; }
      act = { hit: pick(e), x: e.clientX, y: e.clientY, two: e.pointerType === 'touch' && !e.isPrimary, log: [], from: this.user && [...this.user] }; const h = act.hit; if (!h) return;
      const D = this.doors[h.i]; act.local = this._doorPoint(D, D.p, h.p.toArray(), V1, -1).toArray();
      act.free = D.kind === 'slide' || Math.hypot(h.p.x - D.x, h.p.z - D.z) / D.w > 0.28;                            // too close to the hinges there is nothing to pull at
    });
    on('pointermove', e => {
      if (!fingers.has(e.pointerId)) {
        if (e.pointerType === 'mouse') { const h = pick(e), i = h ? h.i + 1 : 0; if (i !== (this.hover || 0)) { this.hover = i; cursor(); this._draw = 2; } }
        return;
      }
      const f = fingers.get(e.pointerId), dx = e.clientX - f[0], dy = e.clientY - f[1]; f[0] = e.clientX; f[1] = e.clientY;
      if (act.pinch) { if (fingers.size > 1) { const s = spread(); this._turn(0, 0, Math.log(act.pinch / s)); act.pinch = s; } return; }
      const mx = Math.abs(e.clientX - act.x), my = Math.abs(e.clientY - act.y);
      if (!act.moved && (Math.hypot(mx, my) < 6 || e.pointerType === 'touch' && my > mx)) return;                    // up and down belongs to the page: it scrolls
      const [x, y, , h] = at(e);
      if (act.hit && act.free && !act.two) { if (this.grab) this.moveDoor(x, y); else this.grabDoor(act.hit.i, x, y, act.local); }
      else {
        const k = 3.77 / h; this._turn(-dx * k, -dy * k);
        act.log.push([performance.now(), -dx * k, -dy * k]); if (act.log.length > 5) act.log.shift();
      }
      act.moved = true; cursor();
    });
    const up = e => {
      if (!fingers.delete(e.pointerId) || !act) return;
      const a = act; if (fingers.size) return;                                       // the last finger of a pinch does nothing
      act = null; cursor();
      if (e.type === 'pointercancel') {                                             // the page scrolls after all: put back what the start of the gesture moved
        if (this.grab) this.undoDoor(); else if (a.moved) { this.user = a.from; this._draw = 2; }
      } else if (this.grab) this.dropDoor();
      else if (a.hit && !a.moved && !a.two && e.type === 'pointerup' && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 12) this.toggleDoor(a.hit.i);
      else if (a.moved && a.log.length > 1 && performance.now() - a.log[a.log.length - 1][0] < 60) {                 // let the view swing out
        const s = (performance.now() - a.log[0][0]) / 1000, v = i => a.log.reduce((n, q) => n + q[i], 0) / s; this._turn(clamp(v(1), -4, 4) * 0.13, clamp(v(2), -4, 4) * 0.13);
      }
    };
    on('pointerup', up); on('pointercancel', up); on('lostpointercapture', up);
    on('pointerleave', () => { if (this.hover) { this.hover = 0; cursor(); this._draw = 2; } });
    on('wheel', e => { if (this._turn(0, 0, clamp(e.deltaY * (e.deltaMode ? 16 : 1) * (e.ctrlKey ? 6 : 1), -120, 120) * 0.0011)) e.preventDefault(); }, { passive: false });   // at the limits the page scrolls
    on('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;                               // the browser's own shortcuts
      const step = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.08], ArrowDown: [0, 0.08], '+': [0, 0, -0.12], '=': [0, 0, -0.12], '-': [0, 0, 0.12] }[e.key];
      if (step) this._turn(...step);
      else if ((e.key === 'Enter' || e.key === ' ') && this.doors.length) this.toggleDoor();
      else if (e.key === 'Home' || e.key === '0') this.focus('all');
      else return;
      e.preventDefault();
    });
  }

  /* ---------------- camera ---------------- */
  /* the visitor turns the view or changes the distance: the camera stays there until the next focus() */
  _turn(az, pol, zoom = 0) {
    const u = this.user ??= (this.camV.fill(0), [...this.cam]), o = this.orbit, l = u[5], d = Math.exp(l);
    // walls close by would push the camera into the model or out of the room: turn only as far as most of the distance remains, but never less freely than now
    const turn = (i, by, bad) => {
      const from = u[i]; u[i] = clamp(from + by, o[i * 2 - 6], o[i * 2 - 5]); if (!by || !bad()) return;
      let ok = from, no = u[i]; for (let n = 0; n < 12; n++) { u[i] = (ok + no) / 2; if (bad()) no = u[i]; else ok = u[i]; } u[i] = ok;
    };
    const r = () => this._ray(u), far = Math.max(1.2 * d, r().lo + 1e-4), room = Math.min(0, r().room) - 1e-4; turn(4, pol, () => r().lo > far || r().room < room);
    const near = Math.min(0.55 * d, r().hi - 1e-4); turn(3, az, () => r().hi < near || r().room < room);
    if (zoom) u[5] = clamp(Math.min(l, Math.log(r().hi)) + zoom, Math.log(o[4]), Math.log(o[5]));          // from where it really stands: a wall may have stopped it
    this.onOrbit?.(); return Math.abs(u[5] - l) > 1e-4;
  }
  /* move to a part of the product ('all', 'glass', 'edge', 'hw', 'door', 'rail', 'frame', 'size') and stay with it when sizes change */
  focus(part = this.part, instant = false) {
    this.part = part; this.user = null;
    if ((part === 'hw' || part === 'edge') && this.isOpen()) this.setDoor(0);        // close-ups are framed for the closed door
    if (instant || this.calm) { this.cam = this._goal(); this.camV.fill(0); this._place(); }
    this._draw = 2;
  }
  _goal() {
    const L = this.layout, a = this.camera.aspect; let v = L.views[this.part] || L.cam;
    if (v.fit) v = this._frame(v, v.fit);
    else if (a < 1.1 && !(L.shared && v === L.cam)) v = { ...v, dist: v.dist * Math.min(1.3, 1.1 / a) };
    return [...v.tgt, v.az, v.pol, Math.log(v.dist)];
  }
  /* corners of everything that has to stay in the picture, doors as they stand */
  _corners() {
    const pts = [...(this.layout.keep || [])];
    this.layout.glass.forEach(p => {
      if (p.shape) return;
      const c = Math.cos(p.ry) * p.w / 2, s = Math.sin(p.ry) * p.w / 2, D = this.doors[p.leaf];
      [-1, 1].forEach(q => [p.yb, p.yb + p.h].forEach(y => { const a = [p.cx + c * q, y, p.cz - s * q]; pts.push(D ? this._doorPoint(D, D.seen, a).toArray() : a); }));
    });
    return pts;
  }
  /* step back and re-centre just enough to keep all corners inside the frame (m = share of the half picture) */
  _frame(v, m) {
    const pts = this._corners(), ty = Math.tan(this.camera.fov * PI / 360), tx = ty * this.camera.aspect;
    const ca = Math.cos(v.az), sa = Math.sin(v.az), cp = Math.cos(v.pol), sp = Math.sin(v.pol), t = [...v.tgt]; let d = v.dist;
    for (let i = 0; i < 6; i++) {
      let l = 9, r = -9, b = 9, u = -9;
      pts.forEach(p => {
        const x = p[0] - t[0], y = p[1] - t[1], z = p[2] - t[2], q = x * sa + z * ca, w = Math.max(d - sp * q - cp * y, 0.4), X = (x * ca - z * sa) / w / tx, Y = (y * sp - q * cp) / w / ty;
        l = Math.min(l, X); r = Math.max(r, X); b = Math.min(b, Y); u = Math.max(u, Y);
      });
      const mx = slip(l, r, m) * d * tx, my = slip(b, u, m) * d * ty;
      t[0] += ca * mx - sa * cp * my; t[1] += sp * my; t[2] -= sa * mx + ca * cp * my;
      d *= Math.max(1, (r - l) / 2 / m, (u - b) / 2 / m);
    }
    return { tgt: t, az: v.az, pol: v.pol, dist: d };
  }
  /* direction from the target to the camera and the stretch of it, lo to hi, that lies inside the room (room < 0: none does) */
  _ray(cam) {
    const [, , , az, pol] = cam, dir = [Math.sin(pol) * Math.sin(az), Math.cos(pol), Math.sin(pol) * Math.cos(az)]; let lo = 0, hi = 1e3;
    dir.forEach((q, i) => { if (Math.abs(q) < 1e-4) return; const [a, b] = this.box[i].map(v => (v - cam[i]) / q); lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b)); });
    return { dir, lo, hi: Math.max(lo, hi), room: hi - lo };
  }
  /* put the camera on its ray, as far out as the walls of the room allow */
  _place() {
    const c = this.cam, { dir, lo, hi } = this._ray(c), d = this.dist = clamp(Math.exp(c[5]), lo, hi); this.camera.position.set(...dir.map((q, i) => c[i] + q * d)); this.camera.lookAt(c[0], c[1], c[2]);
  }
  /* returns true while the camera moves */
  _camera(dt) {
    const goal = this.user || this._goal(), T = this.user ? 0.13 : 0.34; let far = 0;
    for (let i = 0; i < 6; i++) far = Math.max(far, Math.abs(this.cam[i] - goal[i]), Math.abs(this.camV[i]) * 0.3);
    if (far < 1e-6) return false;
    for (let i = 0; i < 6; i++) { if (far < 0.0009) { this.cam[i] = goal[i]; this.camV[i] = 0; } else [this.cam[i], this.camV[i]] = glide(this.cam[i], goal[i], this.camV[i], T, dt); }
    this._place(); return true;
  }

  /* ---------------- frame loop: draws only when something changes ---------------- */
  tick(now = performance.now()) {
    const dt = clamp((now - (this._t || now - 16)) / 1000, 0.001, 0.05), T = this.target, d = this.disp, cut = this._cut; this._t = now;
    if (cut?.wait || cut?.job && !cut.done) return;                                  // nothing is drawn: the last picture stays on the screen
    if (this._size) this._fit();
    let draw = this._draw > 0, pose = this._posed; this._posed = false; if (draw) this._draw--;
    if (cut) {
      const k = cut.k, s = this.calm ? 1 : dt / 0.18;
      if (cut.done) cut.k = Math.min(1, k + s); else if (k > DIM) cut.k = Math.max(DIM, k - s); else if (cut.here) cut.job = this._swap(cut);
      if (cut.k !== k || cut.done) { this.post.exposure = EXPOSURE * cut.k * cut.k; draw = true; }
      if (cut.done && cut.k === 1) this._cut = null;
    } else SIZES.forEach(k => { if (d[k] !== T[k]) { d[k] = Math.abs(d[k] - T[k]) < 0.0004 || this.calm ? T[k] : lerp(d[k], T[k], 1 - Math.exp(-dt * 12)); this.dirty = true; } });
    for (const k in PROGRESS) if (d[k] !== T[k]) { const s = this.calm ? 1 : dt * PROGRESS[k]; d[k] = Math.abs(T[k] - d[k]) <= s ? T[k] : d[k] + Math.sign(T[k] - d[k]) * s; pose = true; }
    for (const k in this.pop) if (this.pop[k] < 1) { this.pop[k] = this.calm ? 1 : Math.min(1, this.pop[k] + dt / 0.65); pose = true; }
    this.doors.forEach((D, i) => {
      if (this.grab?.i === i) return;
      D.seen = D.goal; if (D.p === D.goal && !D.v) return;
      [D.p, D.v] = glide(D.p, D.goal, D.v, D.kind === 'slide' ? 0.3 : 0.34, dt);
      if (Math.abs(D.p - D.goal) < 0.0008 && Math.abs(D.v) < 0.02) { D.p = D.goal; D.v = 0; }
      pose = true;
    });
    if (this._peek === 1 && this.doors.every(D => D.p > D.goal - 0.03)) this._peek = now + 650; else if (this._peek > 1 && now > this._peek) this.setDoor(0);
    const hot = this.hover || this.grab ? 1 : 0; if ((this._hot || 0) !== hot) { this._hot = clamp((this._hot || 0) + Math.sign(hot - (this._hot || 0)) * dt * 7, 0, 1); this._looks(1 - Math.exp(-dt * 7)); this._glow(); draw = true; }
    if (this._look > 0) { this._look -= dt; this._looks(this._look > 0 && !this.calm ? 1 - Math.exp(-dt * 7) : 1); draw = true; }
    if (this.pulse) { this.pulse.t += dt / 0.95; if (this.pulse.t >= 1) this.pulse = null; this._glow(); draw = true; }
    const hg = this.hasDoor() && d.glassP > 0.9 ? Math.max(this._hintGoal || 0, hot) : 0, h0 = this._hintK || 0;
    if (h0 !== hg) { this._hintK = Math.abs(hg - h0) < dt * 3 ? hg : h0 + Math.sign(hg - h0) * dt * 3; this.hintMat.color.set(CYAN).multiplyScalar(0.62 * this._hintK); draw = true; }
    this.hints.forEach(m => { m.visible = (this._hintK || 0) > 0.01; });
    if (this.dirty) { this.dirty = false; this._build(); if (this.user) this._place(); draw = true; } else if (pose) { this._pose(); draw = true; }
    if (this.fx) {
      const f = this.fx, u = this.fxMat.uniforms; f.t += dt; draw = true;
      if (f.mode === 0) { u.t.value = f.t / f.dur; u.k.value = 1; } else { u.t.value = clamp(f.t / (f.mode === 1 ? 0.3 : 0.42), 0, 1); u.k.value = clamp((f.dur - f.t) / 0.8, 0, 1); if (f.mode === 2) this._shardStep(dt, f.t, f.dur); }
      if (f.t >= f.dur) { this.fx = null; this.fxList.forEach(m => m.removeFromParent()); this._sweepShards(); }
    }
    if (this._camera(dt)) draw = true;
    if (draw) { this._render(); this._pace(dt); this.onFrame?.(); }
  }
  _render() {
    // the film inside laminated glass is thinner than a pixel from afar and would flicker: it shows only up close
    const k = clamp(2.6 - this.dist, 0, 1), f = this.filmMat; f.color.copy(this.edgeMat.color).lerp(COL.set('#f3f7f5'), k); f.emissive.copy(this.edgeMat.emissive).lerp(COL.multiplyScalar(0.12), k);
    this.P.before?.(this); this.post.render(this.scene, this.camera);
  }
  /* slow graphics: lower the resolution step by step until movement is smooth again */
  _pace(dt) {
    if (this.thumb || document.hidden) return;
    this._slow = lerp(this._slow ?? 0.016, dt, 0.05); this._n = (this._n || 0) + 1;
    const pr = this.renderer.getPixelRatio(); if (this._n < 70 || this._slow < 0.03 || pr <= 0.8) return;
    this._n = 0; this._slow = 0.016; this._ratio = Math.max(0.8, pr * 0.8); this.resize();
  }
  /* a new size clears the canvas, so it is taken over right before the next picture and never shows as a black frame */
  resize() { this._size = true; this._draw = 2; }
  _fit() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, r = this.renderer; this._size = false; if (!w || !h) return;
    if (this._ratio) { r.setPixelRatio(this._ratio); this._ratio = 0; }
    r.setSize(w, h, false); this.post.setSize(this.canvas.width, this.canvas.height);
    this.camera.aspect = w / h; this.camera.fov = this.thumb ? 46 : w / h < 1.25 ? 50 : 40; this.camera.updateProjectionMatrix();
    this.P.resize?.(this); this.dirty = !!this.layout; this._draw = 2;
  }

  /* ---------------- for the page: screen positions of what the interface points at ---------------- */
  anchors(part = this.part) {
    const L = this.layout; if (!L) return null;
    const at = a => this._project(V1.set(...a)), s = L.spot[part] || L.spot.glass, m = L.glass[L.main], leaf = s === L.spot.glass && m?.cx === s[0] ? m.leaf : -1, D = this.doors[Math.max(0, leaf)];
    return {
      spot: this._project(D && (leaf >= 0 || s === D.grip) ? this._doorPoint(D, D.p, s, V1) : V1.set(...s)),       // a point on a door moves with it
      dims: Object.entries(L.dims).map(([k, [a, b]]) => ({ k, a: at(a), b: at(b), cm: Math.round(this.disp[k] * 100) })),
      // angle = which way on the screen the handle moves from here
      grips: this.doors.map(q => { const open = q.goal > 0.5, g = this._project(this._doorPoint(q, q.p, q.grip, V1)), n = this._project(this._doorPoint(q, q.p + (open ? -0.1 : 0.1), q.grip, V1)); return { ...g, open, angle: Math.atan2(n.y - g.y, n.x - g.x) }; }),
    };
  }
}
