/* GLASS STUDIO — props for the 3D scenes: office chair. */
import * as THREE from 'three';
import { P2, TAU, lerp, ss, lit, own, put, tint, weld, soft, rod, tube, lathe, softShadow } from './props-base.js';

/* conference chair: see-through mesh back in a slim frame, armrests, five-star base with castors; faces +z.
   Eight of them stand round the table, so every curve has just as many segments as show from two metres. */
export function chair(kit) {
  const g = new THREE.Group();
  const back = (x, y) => -.2 - .07 * (1 - (x / .24) ** 2) - .15 * ss(.68, 1.2, y) + .04 * Math.exp(-(((y - .72) / .13) ** 2));   // wraps round the sitter, with a lumbar bow
  const wide = y => .236 - .035 * ss(.85, 1.1, y) - .03 * ss(.66, .54, y), Y = v => .815 + .272 * v, round = v => (1 - Math.min(1, Math.abs(v)) ** 5) ** .2;   // outline: a soft rectangle
  const star = f => Array.from({ length: 5 }, (_, i) => { const a = i / 5 * TAU + .3; return f(Math.sin(a), Math.cos(a), a); });
  put(g, own(kit, 'chair:black', () => {
    const edge = Array.from({ length: 36 }, (_, i) => { const a = i / 36 * TAU, c = Math.cos(a), n = Math.sin(a), y = Y(Math.sign(n) * Math.abs(n) ** .4), x = Math.sign(c) * Math.abs(c) ** .4 * wide(y); return [x, y, back(x, y)]; });
    const p = [
      [tube(edge, .0085, 48, 5, true)],
      [tube([[0, .405, -.06], [0, .4, -.2], [0, .44, -.305], [0, .56, -.325], [0, .72, -.31]], .016, 12, 6)],                               // spine and lumbar bar
      [tube([[-.2, .735, back(.2, .735) - .012], [-.1, .72, -.285], [0, .715, -.3], [.1, .72, -.285], [.2, .735, back(.2, .735) - .012]], .009, 8, 5)],
      [soft(.46, .022, .43, .01, { nx: 2, nz: 2, bend: v => { v.y += .013 * (v.x / .23) ** 2 - .022 * ss(.08, .22, v.z); } }), '#fff', [0, .432, .01]], [soft(.19, .05, .26, .012), '#fff', [0, .4, -.02]],
      [rod([0, .1, 0], [0, .265, 0], .0265, 12)],
    ];
    [-1, 1].forEach(s => p.push(
      [tube([[s * .12, .418, -.01], [s * .24, .42, -.01], [s * .288, .45, -.015], [s * .292, .56, -.02]], .0125, 9, 6)], [new THREE.BoxGeometry(.04, .15, .028), '#fff', [s * .292, .575, -.02]],
      [soft(.082, .026, .255, .012, { nz: 2, bend: v => { v.y += .006 * (1 - (v.z / .13) ** 2); v.x *= 1 - .12 * ss(.02, .13, Math.abs(v.z)); } }), '#fff', [s * .288, .66, .015]],
    ));
    star((x, z, a) => {                                      // twin-wheel castors with a hood
      const t = a + .8;
      [-1, 1].forEach(s => p.push([new THREE.CylinderGeometry(.0275, .0275, .019, 10).rotateZ(P2).rotateY(t), '#fff', [x * .315 + Math.cos(t) * .0145 * s, .0275, z * .315 - Math.sin(t) * .0145 * s]]));
      p.push([new THREE.BoxGeometry(.05, .02, .038), '#fff', [x * .315, .056, z * .315], [0, t, 0]]);
    });
    return weld(p);
  }), kit.mats.black);
  put(g, own(kit, 'chair:seat', () => {
    const top = soft(.49, .062, .47, .024, { nx: 4, nz: 4, c: 2, bend: v => { const u = v.x / .245, w = v.z / .235; if (v.y > 0) v.y += .012 * (1 - u * u) * (1 - w * w); v.y += .014 * u * u - .034 * ss(.3, 1, w); } });
    return weld([[tint(top, '#323236', (x, y) => lerp(.55, 1, ss(-.035, .02, y))), 0, [0, .468, .015]]]);
  }), lit(kit, 'linen'));
  put(g, own(kit, 'chair:mesh', () => {
    const b = new THREE.PlaneGeometry(2, 2, 8, 12), p = b.attributes.position, uv = b.attributes.uv;
    for (let i = 0; i < p.count; i++) { const v = Math.sin(p.getY(i) * P2), y = Y(v), x = p.getX(i) * wide(y) * round(v); p.setXYZ(i, x, y, back(x, y)); uv.setXY(i, x, y); }
    b.computeVertexNormals();
    return tint(b, '#ffffff');
  }), lit(kit, 'mesh'));
  put(g, own(kit, 'chair:alu', () => weld([
    [rod([0, .24, 0], [0, .39, 0], .0135, 10)], [lathe([[0, .066], [.034, .066], [.038, .074], [.036, .1], [.029, .118], [0, .118]], 12)],
    ...star((x, z, a) => [soft(.04, .026, .3, .009, { nz: 3, bend: v => { const t = (v.z + .15) / .3; v.x *= lerp(1, .6, t); v.y *= lerp(1.25, .6, t); v.y -= .022 * t ** 1.4; } }), '#fff', [x * .175, .096, z * .175], [0, a, 0]]),
  ])), kit.mats.alu);
  g.add(softShadow(kit, .82, .82, { round: true, k: .55 }));
  return g;
}
