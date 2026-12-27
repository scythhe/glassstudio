/* GLASS STUDIO — glass panes and the effects that run over them: a sheen after a choice, how each glass type breaks. */
import * as THREE from 'three';
import { cv, web, rng } from './materials3d.js';

function buffers() {
  const pos = [], nor = [], uv = [], idx = [];
  return {
    v(x, y, z, nx, ny, nz) { pos.push(x, y, z); nor.push(nx, ny, nz); uv.push(x, y); return pos.length / 3 - 1; },
    tri(...i) { idx.push(...i); },
    done() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); return g;
    },
  };
}
/* a glass pane from its convex outline (metres, counter-clockwise), centred on z = 0:
   faces = the two transparent faces, ring = polished edge with its fine arris, film = the milky
   interlayer of laminated glass, lines = hairlines that keep the outline readable from afar.
   UVs are in metres so flutes and break patterns keep their real size. */
export function paneGeo(pts, t) {
  const n = pts.length, c = Math.min(0.0011, t * 0.15), z = t / 2, N = [], Q = [], S = [];
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; N.push([(b[1] - a[1]) / l, (a[0] - b[0]) / l]); }
  for (let i = 0; i < n; i++) {
    const p = N[(i + n - 1) % n], q = N[i], dot = p[0] * q[0] + p[1] * q[1], k = c / (1 + dot);
    Q.push([pts[i][0] - (p[0] + q[0]) * k, pts[i][1] - (p[1] + q[1]) * k]);
    const l = Math.hypot(p[0] + q[0], p[1] + q[1]) || 1;
    S.push(dot > 0.9 ? [(p[0] + q[0]) / l, (p[1] + q[1]) / l] : null);       // smooth normals along curves, hard ones at corners
  }
  const F = buffers(), R = buffers(), M = buffers(), line = [];
  [1, -1].forEach(s => {
    const v = Q.map(q => F.v(q[0], q[1], z * s, 0, 0, s));
    for (let i = 1; i < n - 1; i++) s > 0 ? F.tri(v[0], v[i], v[i + 1]) : F.tri(v[0], v[i + 1], v[i]);
  });
  const quad = (B, i, z0, z1, a0, a1, b0, b1, nz) => {                        // a = outline used at z0, b = outline used at z1
    const j = (i + 1) % n, k = Math.sqrt(1 - nz * nz), ni = S[i] || N[i], nj = S[j] || N[i];
    const A = B.v(a0[0], a0[1], z0, ni[0] * k, ni[1] * k, nz), C = B.v(a1[0], a1[1], z0, nj[0] * k, nj[1] * k, nz);
    const D = B.v(b1[0], b1[1], z1, nj[0] * k, nj[1] * k, nz), E = B.v(b0[0], b0[1], z1, ni[0] * k, ni[1] * k, nz);
    B.tri(A, C, D, A, D, E);
  };
  const f = 0.00075, o = 0.00018, out = i => [pts[i][0] + (S[i] || N[i])[0] * o, pts[i][1] + (S[i] || N[i])[1] * o];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = pts[i], b = pts[j];
    quad(R, i, -z + c, z - c, a, b, a, b, 0);
    quad(R, i, z - c, z, a, b, Q[i], Q[j], 0.7071);
    quad(R, i, -z, -z + c, Q[i], Q[j], a, b, -0.7071);
    const e = N[i], p = S[i] ? out(i) : [a[0] + e[0] * o, a[1] + e[1] * o], q = S[j] ? out(j) : [b[0] + e[0] * o, b[1] + e[1] * o];
    quad(M, i, -f, f, p, q, p, q, 0);
    [z, -z].forEach(s => line.push(a[0], a[1], s, b[0], b[1], s));
  }
  const lines = new THREE.BufferGeometry(); lines.setAttribute('position', new THREE.Float32BufferAttribute(line, 3));
  return { faces: F.done(), ring: R.done(), film: M.done(), lines };
}

/* ---------------- effects ---------------- */
const VERT = 'varying vec2 vP;\nvoid main() { vP = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

/* overlay for a pane. mode 0: a sheen runs over it. 1: laminated glass cracks but holds. 2: tempered glass turns into small cubes.
   t = progress 0..1, k = strength, c = impact point, h = pane height (pane coordinates, metres) */
export function paneFx() {
  return new THREE.ShaderMaterial({
    uniforms: { mode: { value: 0 }, t: { value: 0 }, k: { value: 1 }, c: { value: new THREE.Vector2(0, 1) }, h: { value: 2 }, web: { value: null }, cubes: { value: null } },
    vertexShader: VERT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    fragmentShader: `uniform int mode; uniform float t, k, h; uniform vec2 c; uniform sampler2D web, cubes; varying vec2 vP;
      void main() {
        vec3 col = vec3(0.0); float r = length(vP - c);
        if (mode == 0) { float q = vP.y - vP.x * 0.45, m = mix(-0.7, h + 0.7, t), b = (q - m) / 0.2; col = vec3(0.60, 0.86, 0.88) * exp(-b * b) * 0.34; }
        else if (mode == 1) { vec2 u = (vP - c) / 1.5 + 0.5; vec2 s = step(vec2(0.0), u) * step(u, vec2(1.0)); col = vec3(0.86, 0.95, 0.96) * texture2D(web, u).r * s.x * s.y * smoothstep(t * 1.1, t * 1.1 - 0.05, r); }
        else { float e = smoothstep(t * 3.0, t * 3.0 - 0.25, r); col = vec3(0.80, 0.95, 0.93) * (texture2D(cubes, vP / 0.5).r * 0.62 + 0.03) * e; }
        gl_FragColor = vec4(col * k, 1.0);
      }`,
  });
}
/* how the two glass types break: laminated = a web around the impact, tempered = small blunt cubes everywhere */
function crackTex(kind) {
  const px = 1024, r = rng(kind === 'web' ? 5 : 11), [c, g] = cv(px);
  g.fillStyle = '#000'; g.fillRect(0, 0, px, px); g.lineCap = 'round';
  if (kind === 'web') {
    // jagged radial cracks that fork on their way out, tied together by broken rings near the impact
    const o = px / 2, n = 19, rays = [];
    const crack = (a, d, end, w, depth) => {
      const pts = [];
      for (let an = a; d < end; d += 10 + r() * 26) {
        pts.push([o + Math.cos(an) * d, o + Math.sin(an) * d, d]); an += (r() - 0.5) * 0.09;
        if (depth && d > o * 0.2 && r() < 0.09) { crack(an + (r() < 0.5 ? -1 : 1) * 0.12, d, d + (end - d) * (0.4 + r() * 0.5), w * 0.65, depth - 1); }
      }
      for (let i = 1; i < pts.length; i++) { const k = pts[i][2] / o; g.strokeStyle = `rgba(255,255,255,${0.95 - 0.6 * k})`; g.lineWidth = w * (1 - 0.6 * k); g.beginPath(); g.moveTo(pts[i - 1][0], pts[i - 1][1]); g.lineTo(pts[i][0], pts[i][1]); g.stroke(); }
      return pts;
    };
    for (let i = 0; i < n; i++) rays.push(crack((i + (r() - 0.5) * 0.8) / n * 6.283, 5, o * (0.5 + r() * 0.48), 3, 2));
    const near = (ray, d) => ray.reduce((q, p) => Math.abs(p[2] - d) < Math.abs(q[2] - d) ? p : q);
    [20, 38, 60, 88, 124, 172, 236, 318].forEach((d, j) => rays.forEach((ray, i) => {
      if (r() < 0.12 + j * 0.1) return;
      const p = near(ray, d * (0.9 + r() * 0.2)), q = near(rays[(i + 1) % n], d * (0.9 + r() * 0.2));
      g.strokeStyle = `rgba(255,255,255,${0.75 - j * 0.07})`; g.lineWidth = 1.7 - j * 0.1; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
    }));
    const gr = g.createRadialGradient(o, o, 0, o, o, 46); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, px, px);
  } else web(g, px, { rows: 30, r, color: '#fff', width: 2.3, alpha: 1.3, keep: 2, jitter: 0.75, bend: 0.08, spurs: 0.1 });
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}
/* drawn when an effect is shown for the first time */
export const fxTexture = (m, mode) => { const k = [null, 'web', 'cubes'][mode]; if (k) m.uniforms[k].value ??= crackTex(k); };
