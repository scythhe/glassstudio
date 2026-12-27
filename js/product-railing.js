/* GLASS STUDIO — glass railings on a staircase or a terrace: what the 3D studio builds for the current choices.
   Metres; the railing runs along x. The two places are separate downloads, the terrace comes when it is needed. */
import { sheet } from './studio3d.js';
import * as hw from './hardware3d.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), PI = Math.PI;
const scenes = {}, place = d => d.placement === 'balcony' ? 'balcony' : 'stair';
const FILES = { stair: () => import('./scene-stair.js'), balcony: () => import('./scene-terrace.js') };

function layout(d, { aspect }) {
  const stair = d.placement !== 'balcony', L = sheet(), { STAIR, stairViews, terraceViews } = scenes[stair ? 'stair' : 'balcony'];
  const len = d.w, H = d.h, t = d.tt, mount = d.type, n = Math.max(1, Math.ceil(len / 1.25)), pw = len / n, gap = 0.008;
  L.shared = true;                                                           // one room for every mounting system
  const x0 = stair ? STAIR.x0 : -len / 2;
  const steps = Math.max(3, Math.round(len / 0.28)), run = len / steps, k = stair ? STAIR.rise / run : 0, ang = Math.atan(k), ca = Math.cos(ang);
  const nose = x => stair ? STAIR.rise + (x - x0) * k : 0;                   // line through the step noses, or the deck
  const off = 0.032, face = stair ? STAIR.Dz : 0;                            // plane the fixings bolt onto
  const gz = mount === 'standoff' ? face + off + t / 2 : mount === 'channel' ? (stair ? face + 0.039 : -0.07) : face - 0.07;
  const base = { standoff: stair ? -0.42 : -0.27, channel: stair ? -0.395 : 0.022, spigot: stair ? 0.02 : 0.05 }[mount];
  L.span = stair ? { L: len, n: steps, run, rise: STAIR.rise, x0, Dz: STAIR.Dz } : len;

  for (let j = 0; j < n; j++) {
    const xs = x0 + j * pw + gap / 2, w = pw - gap;
    if (stair) {                                                             // the lower edge follows the steps; at the foot of the stairs it is cut level above the floor
      const oy = nose(xs) + base, f = Math.max(0, 0.01 - oy), c = f / k;
      L.glass.push({ shape: [[0, f], ...(c > 0.01 && c < w - 0.01 ? [[c, f]] : []), [w, Math.max(w * k, f)], [w, w * k + H - base], [0, H - base]], w, h: H - base + w * k, ox: xs, oy, oz: gz, ry: 0, leaf: -1 });
    }
    else L.pane(w, H - base, xs + w / 2, gz, 0, base);
    if (mount === 'standoff') [0.18, 0.82].forEach(q => {
      const x = stair ? Math.max(xs + w * q, x0 + 0.23 / k) : xs + w * q;    // the first ones need the flank of the stairs behind them
      (stair ? [-0.24, -0.355] : [-0.08, -0.2]).forEach(y => L.fit('standoff', [{ t, gap: off }], [x, nose(x) + y, gz], { tag: 'mount' }));
    });
    if (mount === 'spigot') [0.2, 0.8].forEach(q => {
      let x = xs + w * q, y = 0, foot = 0;
      if (stair) { const i = clamp(Math.floor((x - x0) / run), 0, steps - 1); x = clamp(x0 + (i + 0.5) * run, xs + 0.06, xs + w - 0.06); y = (i + 1) * STAIR.rise; foot = Math.max(0, nose(x) + base - y - 0.05); }
      L.fit('spigot', [{ t, foot: Math.round(foot * 1e3) / 1e3 }], [x, y, gz], { tag: 'mount' });
    });
  }
  const mid = x0 + len / 2, slope = len / ca, along = { r: [0, 0, ang], fresh: true };
  if (mount === 'channel') {
    const y = base - 0.022 / ca, lead = stair ? Math.max(0, (0.006 - nose(x0) - y) / k) : 0, x = mid + lead / 2;      // begins where it clears the floor
    L.fit('shoe', [(len - lead) / ca, { t }], [x, nose(x) + y, gz], { ...along, tag: 'mount' });
  }
  // handrail: slim cap on the glass edge, or a round / square tube carried above it
  const edge = x => nose(x) + H, up = 0.075;
  if (d.rail === 'cap') L.fit('handrail', ['cap', slope, { t }], [mid, edge(mid), gz], { ...along, tag: 'rail' });
  if (d.rail === 'round' || d.rail === 'square') {
    L.fit('handrail', [d.rail, slope, { t }], [mid - Math.sin(ang) * up, edge(mid) + Math.cos(ang) * up, gz], { ...along, tag: 'rail' });
    for (let j = 0; j < n; j++) (pw > 0.7 ? [0.16, 0.84] : [0.5]).forEach(q => { const x = x0 + (j + q) * pw; L.fit('saddle', [d.rail, { t, rise: up }], [x, edge(x), gz], { r: [0, 0, ang], tag: 'rail' }); });
  }

  const v = stair ? stairViews(len, H, aspect) : terraceViews(len, aspect), xe = x0 + len, near = stair ? xe - Math.min(0.75, pw) : xe;
  L.cam = stair ? v.all : v[d.side === 'in' ? 'in' : 'out'];
  const s = !stair && d.side === 'in' ? -1 : 1;                             // close-ups stay on the side the visitor is looking from
  const az = a => s > 0 ? a : PI + a;                                       // from the terrace they look outwards along the railing, away from the side walls
  const fixX = xe - pw * 0.18, fixY = nose(fixX) + (mount === 'standoff' ? (stair ? -0.29 : -0.14) : stair ? (mount === 'channel' ? -0.33 : 0.06) : 0.06);
  L.views = {
    edge: { tgt: [xe - 0.1, edge(xe) - 0.1, gz], az: az(0.8), pol: 1.18, dist: 1.05 },
    rail: { tgt: [xe - 0.22, edge(xe) - 0.02, gz], az: az(0.86), pol: 1.22, dist: 1.25 },
    hw: { tgt: [fixX - 0.12, fixY + 0.1, gz], az: az(0.5), pol: s > 0 ? 1.36 : 0.95, dist: 1.5 },
  };
  L.spot = { glass: [mid, nose(mid) + H * 0.62, gz], edge: [xe, edge(xe) - 0.03, gz], hw: [fixX, fixY, gz], rail: [near - 0.2, edge(near - 0.2) + (d.rail === 'round' || d.rail === 'square' ? up : 0), gz], place: [mid, edge(mid), gz] };
  L.dims = stair
    ? { w: [[x0, 0.02, STAIR.Dz + 0.32], [xe, 0.02, STAIR.Dz + 0.32]], h: [[xe + 0.1, nose(xe), gz + 0.02], [xe + 0.1, edge(xe), gz + 0.02]] }
    : { w: [[x0, base < 0 ? -0.42 : -0.1, 0.1], [xe, base < 0 ? -0.42 : -0.1, 0.1]], h: [[s * (len / 2 + 0.12), 0, 0.08], [s * (len / 2 + 0.12), H, 0.08]] };
  return L;
}

const ROOMS = {
  stair: {
    key: 'stair', orbit: [-0.6, 0.9, 0.75, 1.62, 0.8, 9], box: [[-0.8, 9.3], [0.35, 7.5], [1.5, 8.8]],
    prep: kit => scenes.stair.stairPrep(kit), build: kit => scenes.stair.stairRoom(kit), span: (kit, s) => scenes.stair.stairSpan(kit, s),
  },
  balcony: {
    key: 'terrace', env: 'dusk', sky: () => scenes.balcony.terraceEnv(),
    prep: kit => scenes.balcony.terracePrep(kit), build: kit => scenes.balcony.terraceRoom(kit), span: (kit, s) => scenes.balcony.terraceSpan(kit, s),
    at: d => {
      const X = Math.max(7.6, d.w + 1.2) / 2 - 0.5;                          // the terrace grows with the railing
      return d.side === 'in' ? { orbit: [PI - 0.95, PI + 0.95, 0.95, 1.55, 0.8, 5.6], box: [[-X, X], [0.9, 2.3], [-4.2, -0.7]] } : { orbit: [-1.15, 1.15, 0.95, 1.6, 0.8, 12], box: [[-14, 14], [-0.3, 7], [0.5, 14]] };
    },
  },
};
export default {
  lights: ['niche', 'pend', 'sconces'], hw, layout, room: d => ROOMS[place(d)],
  defaults: { finish: 'chrome', t: 0.0215, lam: true, placement: 'stair', side: 'out' },
  load: async d => { const k = place(d); scenes[k] ??= await FILES[k](); },
};
