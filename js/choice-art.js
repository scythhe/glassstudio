/* GLASS STUDIO — small line illustrations for the answer cards of the builder.
   art(key, v, product) returns an inline SVG string (64 x 64) or '' when there is no picture.
   White = structure, cyan = glass, amber = light; what tells two answers apart is the brightest part.
   The drawings are complete without CSS. Moving parts are <g class="a-mv"> and carry their end pose
   in --to, the stylesheet only decides when they move (hover, focus, selected). */

/* ---------------- drawing helpers ---------------- */
const CY = 'var(--cyan)', AM = 'var(--amber)';
const num = (v) => +v.toFixed(1);
const pts = (p) => p.map(([x, y]) => `${num(x)} ${num(y)}`).join('L');
const add = ([x, y], [u, v], k = 1) => [x + u * k, y + v * k];
const path = (paint, d) => `<path ${paint} d="${d}"/>`;
const line = (paint, ...p) => path(paint, `M${pts(p)}`);
const shape = (paint, ...p) => path(paint, `M${pts(p)}Z`);
const dot = (paint, x, y, r) => `<circle ${paint} cx="${num(x)}" cy="${num(y)}" r="${r}"/>`;
const box = (paint, x, y, w, h, r = 0) => `<rect ${paint} x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}"${r ? ` rx="${r}"` : ''}/>`;
const move = (to, [ox, oy], body) => `<g class="a-mv" style="--to:${to};transform-origin:${num(ox)}px ${num(oy)}px">${body}</g>`;

/* paint: line opacity, line width, fill opacity */
const white = (o, w = 1.3, fill = 0) => `stroke-opacity="${o}" stroke-width="${w}"${fill ? ` fill="#fff" fill-opacity="${fill}"` : ''}`;
const glass = (o, w = 1.3, fill = .1) => `stroke="${CY}" stroke-opacity="${o}" stroke-width="${w}" fill="${CY}" fill-opacity="${fill}"`;
const light = (o, w, fill = 0) => `stroke="${AM}" stroke-opacity="${o}" stroke-width="${w}"${fill ? ` fill="${AM}" fill-opacity="${fill}"` : ''}`;
const solid = (o = 1, c = '#fff') => `stroke="none" fill="${c}" fill-opacity="${o}"`;

/* a block with its cut end facing us and its length running away along d */
function prism(x, y, w, h, d, end, top, side) {
  const a = [x, y], b = [x + w, y], c = [x + w, y + h];
  return shape(side, b, c, add(c, d), add(b, d)) + shape(top, a, b, add(b, d), add(a, d)) + box(end, x, y, w, h);
}

/* ---------------- glass type and surface ---------------- */
/* one pane in slight perspective: (u, v) 0..1 on its face -> picture */
const PANE = [[20, 6.5], [57, 10.5], [57, 48.5], [20, 57]];
const onPane = ([u, v]) => {
  const [a, b, c, d] = PANE, mix = (i) => (a[i] * (1 - u) + b[i] * u) * (1 - v) + (d[i] * (1 - u) + c[i] * u) * v;
  return [mix(0), mix(1)];
};
/* a strip of its left edge, t 0..1 from the front face to the back */
const edge = (paint, t0, t1, deep) => {
  const at = (t) => [[20 - deep * t, 6.5 + 1.6 * t], [20 - deep * t, 57 - 3 * t]];
  return shape(paint, ...at(t0), ...at(t1).reverse());
};
const thin = edge(glass(.75, 1.3, .12), 0, 1, 5);
function laminated() {
  // cracks run from the hit through a kink to their end; the kinks also carry the web
  const hit = [.47, .4], mid = (p, k) => hit.map((h, i) => h + (p[i] - h) * k);
  const rays = [[[.67, .3], [.85, .26], [1, .13]], [[.71, .45], [.88, .58]], [[.6, .59], [.64, .8], [.74, 1]], [[.42, .63], [.3, .84]], [[.25, .5], [0, .63]], [[.25, .33], [.1, .17]], [[.44, .2], [.5, 0]]];
  return edge(glass(.75, 1.3, .12), .62, 1, 13) + edge(glass(.75, 1.3, .12), 0, .38, 13) + edge(solid(.95), .4, .6, 13) + shape(glass(.9, 1.4), ...PANE)
    + shape(white(.6, 1.1), ...rays.map(([k]) => onPane(k))) + shape(white(.6, 1.1), ...rays.map(([k], i) => onPane(mid(k, i % 2 ? .44 : .52))))
    + rays.map((r) => line(white(.95, 1.2), onPane(hit), ...r.map(onPane))).join('');
}
function tempered() {
  const crack = [[1, .47], [.89, .47], [.87, .58], [.74, .57], [.72, .69], [.57, .7], [.55, .82], [.4, .84], [.38, 1]];
  // [x, y, turned by, falls by]: the further from the break, the looser
  const cubes = [[57.5, 33.5, 6, 2], [51.5, 38, -10, 2], [45.5, 43.5, 9, 2], [39.5, 50.5, -7, 2], [58.5, 41.2, 24, 4], [52.3, 45.8, -26, 4], [46.3, 51.6, 16, 4], [59.3, 49.2, -18, 6], [53, 54, 36, 6]];
  const cube = ([x, y, r, fall]) => move(`translateY(${fall}px) rotate(${Math.sign(r) * 3 * fall}deg)`, [x, y],
    box(`${glass(1, 1.2, .45)} transform="rotate(${r} ${x} ${y})"`, x - 2.2, y - 2.2, 4.4, 4.4, 1));
  return thin + shape(glass(.8), PANE[0], PANE[1], ...crack.map(onPane), PANE[3]) + cubes.map(cube).join('');
}
const smooth = () => thin + shape(glass(.9, 1.4), ...PANE) + line(white(.95), onPane([.2, .5]), onPane([.52, .12])) + line(white(.95), onPane([.3, .8]), onPane([.84, .16]));
function fluted() {
  const N = 6, at = (i, v) => pts([onPane([i / N, v])]), ribs = [...Array(N + 1).keys()];
  const wave = (order, v, bulge) => order.slice(1).map((i, k) => `Q${at((i + order[k]) / 2, bulge)} ${at(i, v)}`).join('');
  return thin + path(glass(.9, 1.4), `M${at(0, 0)}${wave(ribs, 0, -.09)}L${at(N, 1)}${wave([...ribs].reverse(), 1, 1.09)}Z`)
    + ribs.slice(1, -1).map((i) => line(white(.95, 1.2), onPane([i / N, 0]), onPane([i / N, 1]))).join('');
}

/* ---------------- placement ---------------- */
function stair() {
  const nose = (x) => 46.5 - (x - 15.5) * 8 / 13;             // the slope through the step edges
  const pane = (a, b) => shape(glass(1, 1.5, .12), [a, nose(a) - 17], [b, nose(b) - 17], [b, nose(b) + 9.5], [a, nose(a) + 9.5]);
  return path(white(.9), 'M1.5 54.5H15.5V46.5H28.5V38.5H41.5V30.5H54.5V22.5H62.5')
    + [0, 1, 2, 3].map((i) => dot(solid(1, AM), 11.2 + 13 * i, 50 - 8 * i, 1.3)).join('') + pane(6.5, 31.5) + pane(34, 59);
}
function balcony() {
  return line(white(.5, 1.2), [.5, 33.5], [63.5, 33.5]) + path(light(1, 1.3, .3), 'M26 33.5a6 6 0 0 1 12 0z')
    + shape(white(.6, 1.2, .05), [7, 42.5], [57, 42.5], [62.5, 46.5], [1.5, 46.5]) + box(white(.85, 1.3, .12), 1.5, 46.5, 61, 5)
    + [[5.5, 16], [24.5, 15], [42.5, 16]].map(([x, w]) => box(glass(1, 1.5), x, 15.5, w, 29)).join('');
}

/* ---------------- doors ---------------- */
const TOP = 10.5, FLOOR = 50.5, DROP = .4;                    // DROP: how far a step towards us moves down the picture
const rad = (a) => a * Math.PI / 180;
const gleam = (x) => line(white(.4, 1.1), [x, 28], [x + 7, 18.5]);
const fixed = (x, w) => box(glass(.6, 1.2, .06), x, TOP, w, FLOOR - TOP) + gleam(x + w * .3);
const head = box(white(.7, 1.2, .1), 3.5, 7.5, 57, 3);
const sill = (x, w) => box(white(.7, 1.2, .1), x, FLOOR, w, 3);
const jamb = (x) => line(white(.7), [x, TOP], [x, FLOOR + 3]);
/* a hinged leaf, ajar by a0, that opens to a1; dir: the side of the hinge it extends to */
function leaf(hx, w, dir, a0, a1) {
  const tip = (a) => [dir * w * Math.cos(rad(a)), w * Math.sin(rad(a)) * DROP];
  const [x, y] = tip(a0), [x1, y1] = tip(a1), skew = Math.atan((y1 - y) / x1) / rad(1);
  const keep = ' vector-effect="non-scaling-stroke"';         // lines must not get thinner while the leaf turns
  const arc = path(white(.65, 1.2), `M${hx + dir * w} ${FLOOR}A${w} ${w * DROP} 0 0 ${dir < 0 ? 0 : 1} ${hx} ${FLOOR + w * DROP}`);
  const handle = [hx + x * .84, 26 + y * .84];
  return arc + move(`skewY(${num(skew)}deg) scaleX(${(x1 / x).toFixed(2)})`, [hx, FLOOR],
    shape(glass(1, 1.5, .16) + keep, [hx, TOP], [hx + x, TOP + y], [hx + x, FLOOR + y], [hx, FLOOR]) + line(white(1, 1.7) + keep, handle, add(handle, [0, 10])))
    + [16, 40].map((h) => box(solid(), hx - 1.7, h, 3.4, 5.5, .8)).join('');
}
const DOORS = {
  none: () => head + sill(3.5, 57) + box(glass(1, 1.4), 4.5, TOP, 55, 40) + [23.5, 40.5].map((x) => line(glass(1), [x, TOP], [x, FLOOR])).join('') + [9, 28, 46].map(gleam).join(''),
  swing: () => head + sill(3.5, 25) + fixed(4.5, 23) + jamb(60.5) + leaf(59, 30, -1, 36, 68),
  sliding: () => fixed(4.5, 26) + sill(3.5, 28) + jamb(60.5) + box(white(.95, 1.3, .2), 3.5, 6.5, 57, 3)
    + move('translateX(-12.5px)', [0, 0], box(glass(1, 1.5, .16), 19.5, 13.5, 28, 37) + [25, 42].map((x) => dot(white(1, 1.3, .3), x, 11.5, 2)).join('') + line(white(1, 1.7), [42.5, 27], [42.5, 37]))
    + path(white(.95, 1.4), 'M48 58.5H26M31 55L26 58.5L31 62'),
  double: () => head + jamb(5.5) + jamb(58.5) + leaf(7, 25, 1, 34, 66) + leaf(57, 25, -1, 34, 66),
};

/* ---------------- handrail: always the same glass end, only the profile changes ---------------- */
const RUN = [35, -9];
const metal = (o, w, c = '#1f2325') => `stroke-opacity="${o}" stroke-width="${w}" fill="${c}"`;     // opaque: hides what is behind it
const LIT = '#4a5053', END = white(1, 1.4, .9);               // top faces catch the light, the cut end is what you recognise
const panel = (bare) => prism(12, 34, 9, 40, RUN, glass(bare ? 1 : .8, 1.3, .22), glass(1, bare ? 1.6 : 1.2, bare ? .6 : .14), glass(.65, 1.2, .07));
const brackets = [.32, .84].map((t) => box(metal(.8, 1.2), 14.8 + RUN[0] * t, 26.4 + RUN[1] * t, 3.4, 7.9)).join('');
const RAILS = {
  none: () => panel(true),
  cap: () => {
    const u = [[9, 30.5], [24, 30.5], [24, 42], [21, 42], [21, 34], [12, 34], [12, 42], [9, 42]], far = u.map((p) => add(p, RUN));
    return panel() + shape(metal(.85, 1.3), u[1], u[2], far[2], far[1]) + shape(metal(.9, 1.3, LIT), u[0], u[1], far[1], far[0]) + shape(END, ...u);
  },
  round: () => {
    const c = [16.5, 18], r = 7.5, k = r / Math.hypot(...RUN), n = [-RUN[1] * k, RUN[0] * k], a = add(c, n, -1), b = add(c, n);
    return panel() + brackets + path(metal(.85, 1.3), `M${pts([a, add(a, RUN)])}A${r} ${r} 0 0 1 ${pts([add(b, RUN), b])}A${r} ${r} 0 0 0 ${pts([a])}`) + dot(END, ...c, r);
  },
  square: () => panel() + brackets + prism(9, 10.5, 15, 15, RUN, END, metal(.9, 1.3, LIT), metal(.85, 1.3)),
};

/* ---------------- thickness ---------------- */
const MM = 2.2;                                               // picture units per millimetre, the same for every product
const measure = (a, b) => line(white(.95), [a, 60], [b, 60]) + [a, b].map((x) => line(white(.95), [x, 57.6], [x, 62.4])).join('');
function thickness(v, product) {
  const y = 14, h = 40;
  if (product === 'railing') {                                // '1010' = 10 mm glass + 1.5 mm film + 10 mm glass
    const s = String(v), t = +s.slice(0, s.length / 2) * MM, f = 1.5 * MM, w = 2 * t + f, d = [6, -5], x = 32 - (w + d[0]) / 2;
    if (!t) return '';
    const ply = (px, side) => prism(px, y, t, h, d, glass(1, 1.4, .24), glass(.85, 1.2), side);
    return ply(x, solid(0)) + ply(x + t + f, glass(.65, 1.2, .07)) + prism(x + t, y, f, h, d, solid(.95), solid(.6), solid(0)) + measure(x, x + w);
  }
  const w = +v * MM, d = [27, -8], x = 32 - (w + d[0]) / 2, x1 = x + w;
  if (!w) return '';
  // a mirror is the same pane with a silver coat on its back and a stronger reflection
  return prism(x, y, w, h, d, glass(1, 1.5, .3), glass(.9, 1.2, .16), glass(.65, 1.2, .07)) + measure(x, x1)
    + (product === 'mirror' ? line(white(1, 2), add([x, y], d), [x, y], [x, y + h]) + line(white(.8, 1.2), [x1 + 6, 33], [x1 + 15, 21]) + line(white(.8, 1.2), [x1 + 8, 41], [x1 + 21, 23.5])
      : line(white(.4, 1.1), [x1 + 8, 35], [x1 + 17, 23]));
}

/* ---------------- walk-in hardware ---------------- */
/* a room corner: a = along the right wall, b = along the left wall, h = height; the panel stands off the right wall */
const spot = (a, b, h) => [27 + 33 * a - 23 * b, 38 + 12 * a + 14 * b - h];
const walkin = line(white(.5, 1.2), spot(0, 1, 0), spot(0, 0, 0), spot(1, 0, 0)) + line(white(.5, 1.2), spot(0, 0, 0), spot(0, 0, 34))
  + shape(glass(1, 1.4, .12), spot(.6, 0, 0), spot(.6, 1, 0), spot(.6, 1, 32), spot(.6, 0, 32));
const HW = {
  true: () => walkin + line(white(1, 1.8), spot(0, .66, 32), spot(.6, .66, 32)) + dot(solid(), ...spot(0, .66, 32), 2.6)
    + [spot(.6, .66, 32), spot(.6, 0, 26), spot(.6, 0, 7)].map(([x, y]) => box(solid(), x - 3, y - 2.8, 6, 5.6, 1)).join(''),
  false: () => walkin + shape(white(1, 1.2, 1), spot(.6, -.05, 2), spot(.6, 1.05, 2), spot(.6, 1.05, -1.6), spot(.6, -.05, -1.6)),
};

/* ---------------- mirror extras ---------------- */
const NIGHT = ' fill="#12181a"', HAZE = ' fill="#555b5d"';    // a mirror is opaque: the glow stays behind it
const frame = (paint) => box(paint, 12.5, 9.5, 39, 45, 3);
const shine = (o, w = 1.4) => line(white(o, w), [19.5, 33], [35, 16.5]) + line(white(o, w), [21.5, 43], [45, 18]);
const drop = (x, y, r) => path(solid(), `M${x} ${num(y - 2 * r)}C${num(x + r / 2)} ${num(y - 1.1 * r)} ${num(x + r)} ${num(y - .6 * r)} ${num(x + r)} ${y}a${r} ${r} 0 0 1-${2 * r} 0C${num(x - r)} ${num(y - .6 * r)} ${num(x - r / 2)} ${num(y - 1.1 * r)} ${x} ${num(y - 2 * r)}z`);
const LED = {
  // the glow: eight ever narrower strokes, fine enough not to show as rings
  true: () => [.035, .045, .055, .07, .085, .1, .12, .15].map((o, i) => frame(light(o, 17 - 2 * i))).join('') + frame(light(1, 1.6) + NIGHT) + shine(.55),
  false: () => frame(white(.75) + NIGHT) + shine(.55),
};
const FOG = {
  true: () => frame(white(.85) + NIGHT) + shine(1),
  // the same reflection, blurred, and condensation
  false: () => frame(white(.85) + HAZE) + [8, 6, 4.5, 3].map((w) => shine(.07, w)).join('') + drop(24, 44, 2) + drop(34, 36, 2) + drop(43.5, 45, 2) + drop(20.5, 21, 1.5),
};

const ART = { glassType: { laminated, tempered }, surface: { smooth, fluted }, placement: { stair, balcony }, door: DOORS, rail: RAILS, hw: HW, led: LED, antifog: FOG };

export function art(key, v, product) {
  const body = key === 'thickness' ? thickness(v, product) : ART[key]?.[String(v)]?.() || '';
  return body && `<svg class="art-svg${key === 'rail' ? ' a-fade' : ''}" viewBox="0 0 64 64" aria-hidden="true" focusable="false" fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}
