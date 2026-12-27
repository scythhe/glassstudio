/* GLASS STUDIO — last step of every 3D picture: a soft glow around the lamps, tone mapping, sRGB.
   The scene is always drawn into a floating-point buffer first. That way each material needs only one shader
   (the pass behind the glass uses the same one) and small lamps keep their real brightness for the glow. */
import * as THREE from 'three';

const VERT = 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const LEVELS = 6, STRENGTH = 0.15, THRESHOLD = 2.2;

export class Post {
  constructor(renderer, glow = true) {
    const has = k => renderer.extensions.has(k), type = has('EXT_color_buffer_float') || has('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.r = renderer; this.exposure = 1;
    this.main = new THREE.WebGLRenderTarget(1, 1, { type, samples: 4 });
    this.levels = glow ? Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: false })) : [];
    const mat = (uniforms, fragmentShader, blending = THREE.NoBlending) => new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])), vertexShader: VERT, fragmentShader, blending, depthTest: false, depthWrite: false });
    const head = 'uniform sampler2D map; uniform vec2 px; varying vec2 vUv;\nvec3 s(float x, float y) { return texture2D(map, vUv + vec2(x, y) * px).rgb; }\n';
    // halve the picture; the first time only what is brighter than the threshold passes, single hot pixels count less
    this.down = mat({ map: null, px: new THREE.Vector2(), cut: 0 }, `${head} uniform float cut;
      void main() {
        vec3 c = s(0.0, 0.0) * 0.125 + (s(-1.0, -1.0) + s(1.0, -1.0) + s(-1.0, 1.0) + s(1.0, 1.0)) * 0.125
          + (s(-2.0, 0.0) + s(2.0, 0.0) + s(0.0, -2.0) + s(0.0, 2.0)) * 0.0625 + (s(-2.0, -2.0) + s(2.0, -2.0) + s(-2.0, 2.0) + s(2.0, 2.0)) * 0.03125;
        if (cut > 0.0) { float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c *= smoothstep(cut * 0.8, cut * 1.2, l) * min(1.0, 14.0 / max(l, 1e-3)); }
        gl_FragColor = vec4(c, 1.0);
      }`);
    this.up = mat({ map: null, px: new THREE.Vector2() }, `${head}
      void main() { gl_FragColor = vec4(s(0.0, 0.0) * 0.25 + (s(-1.0, 0.0) + s(1.0, 0.0) + s(0.0, -1.0) + s(0.0, 1.0)) * 0.125 + (s(-1.0, -1.0) + s(1.0, -1.0) + s(-1.0, 1.0) + s(1.0, 1.0)) * 0.0625, 1.0); }`, THREE.AdditiveBlending);
    // Khronos neutral tone mapping, sRGB, and a grain below one step of brightness so that dark walls show no bands
    this.out = mat({ map: null, glow: null, k: glow ? STRENGTH : 0, exposure: 1 }, `uniform sampler2D map, glow; uniform float k, exposure; varying vec2 vUv;
      vec3 tone(vec3 c) {
        float x = min(c.r, min(c.g, c.b)); c -= x < 0.08 ? x - 6.25 * x * x : 0.04;
        float p = max(c.r, max(c.g, c.b)); if (p < 0.76) return c;
        float n = 1.0 - 0.0576 / (p - 0.52); return mix(c * n / p, vec3(n), 1.0 - 1.0 / (0.15 * (p - n) + 1.0));
      }
      void main() {
        vec3 c = texture2D(map, vUv).rgb; if (k > 0.0) c += texture2D(glow, vUv).rgb * k;
        c = tone(max(c, 0.0) * exposure); c = mix(1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, c * 12.92, vec3(lessThan(c, vec3(0.0031308))));
        gl_FragColor = vec4(c + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0, 1.0);
      }`);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.quad = new THREE.Mesh(g, this.out); this.quad.frustumCulled = false; this.cam = new THREE.Camera();
  }
  /* size in real pixels */
  setSize(w, h) { this.main.setSize(w, h); this.levels.forEach(t => { w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); t.setSize(w, h); }); }
  pass(mat, from, to) {
    if (from) { mat.uniforms.map.value = from.texture; mat.uniforms.px?.value.set(1 / from.width, 1 / from.height); }
    this.quad.material = mat; this.r.setRenderTarget(to); this.r.render(this.quad, this.cam);
  }
  /* start compiling the shaders; returns promises */
  compile() {
    const L = this.levels[0], jobs = [[this.out, null], ...(L ? [[this.down, L], [this.up, L]] : [])];
    return jobs.map(([mat, to]) => { this.quad.material = mat; this.r.setRenderTarget(to); const job = this.r.compileAsync(this.quad, this.cam); this.r.setRenderTarget(null); return job; });
  }
  render(scene, camera) {
    const r = this.r, L = this.levels; r.setRenderTarget(this.main); r.render(scene, camera);
    if (L.length) {
      const keep = r.autoClear; r.autoClear = false;
      L.forEach((t, i) => { this.down.uniforms.cut.value = i ? 0 : THRESHOLD; this.pass(this.down, i ? L[i - 1] : this.main, t); });
      for (let i = L.length - 1; i > 0; i--) this.pass(this.up, L[i], L[i - 1]);
      this.out.uniforms.glow.value = L[0].texture; r.autoClear = keep;
    }
    this.out.uniforms.exposure.value = this.exposure; this.pass(this.out, this.main, null);
  }
  dispose() { [this.main, ...this.levels, this.down, this.up, this.out, this.quad.geometry].forEach(o => o.dispose()); }
}
