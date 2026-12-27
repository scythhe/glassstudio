/* GLASS STUDIO — glass partitions: what the 3D studio builds for the current choices. Metres; the partition
   stands on the line z = 3.2 between the lobby and the meeting room, from the left wall x = 0. */
import { sheet } from './studio3d.js';
import * as hw from './hardware3d.js';
import * as OFFICE from './scene-office.js';

const OFF = { W: 7, D: 3.2, RH: 3.3 };                    // the room: width, line of the partition, height
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function layout(d, { thumb }) {
  const L = sheet(), W = d.w, H = d.h, D = OFF.D, t = d.tt, sys = d.type, door = d.door || 'none', framed = sys !== 'frameless';
  const prof = framed ? 0.04 : 0.03, yb = prof - 0.006, gh = H - 2 * yb, up = H - 2 * prof, pr = { tag: 'profile' };      // the glass reaches a little into the profiles
  const dw = door === 'none' ? 0 : clamp(W - 0.3, 0.6, door === 'double' ? 1.6 : 0.9);
  const rest = W - dw, n = Math.max(1, Math.ceil(rest / 1.2)), mw = rest / n, x0 = rest;
  const grid = (a, w, y0, h, z, leaf) => {                                   // loft muntins over a field
    [1 / 3, 2 / 3].forEach(k => L.box([w, 0.022, 0.04], [a + w / 2, y0 + h * k, z], { ...pr, leaf }));
    const k = Math.max(1, Math.round(w / 0.45));
    for (let j = 1; j < k; j++) L.box([0.022, h, 0.04], [a + j * w / k, y0 + h / 2, z], { ...pr, leaf });
  };
  for (let i = 0; i < n; i++) {
    L.pane(mw - 0.004, gh, mw * (i + 0.5), D, 0, yb);
    if (sys === 'loft') grid(i * mw, mw, yb, gh, D, -1);
  }
  L.box([W, prof, 0.05], [W / 2, H - prof / 2, D], pr);
  L.box([rest, prof, 0.05], [rest / 2, prof / 2, D], pr);                    // no threshold in the doorway
  if (framed) for (let i = 0; i <= n; i++) L.box([0.032, up, 0.05], [i === 0 ? 0.016 : i === n ? rest - 0.016 : i * mw, H / 2, D], pr);

  /* one door leaf between a and b. Frameless leaves carry patch fittings, framed ones their own profile. */
  const leafAt = (a, b, z, i, { lo = 0.01, hi = H - prof - 0.006, handleX, twoSided = true }) => {
    const h = hi - lo, w = b - a, y = 1.05;
    if (framed) {
      const s = 0.036, o = { ...pr, leaf: i };
      L.pane(w - 2 * s + 0.01, h - 2 * s + 0.01, (a + b) / 2, z, 0, lo + s - 0.005, i);
      [a + s / 2, b - s / 2].forEach(x => L.box([s, h, 0.04], [x, (lo + hi) / 2, z], o));
      [lo + s / 2, hi - s / 2].forEach(yy => L.box([w - 2 * s, s, 0.04], [(a + b) / 2, yy, z], o));
      if (sys === 'loft') grid(a + s, w - 2 * s, lo + s, h - 2 * s, z, i);
    } else L.pane(w, h, (a + b) / 2, z, 0, lo, i);
    const tt = framed ? 0.04 : t;
    if (twoSided) L.fit('pull', [{ len: 0.46, r: 0.012, gap: 0.042, t: tt }], [handleX, y, z], { leaf: i, tag: 'handle' });
    else L.slidePull(handleX, y, z, tt, i, 0.46);
  };
  const swing = (a, b, hingeRight, i) => {
    const hi = H - prof - 0.006, lo = 0.01, hx = hingeRight ? b : a, s = hingeRight ? -1 : 1;
    leafAt(a, b, D, i, { handleX: hingeRight ? a + (framed ? 0.018 : 0.075) : b - (framed ? 0.018 : 0.075) });
    const ax = framed ? hx : hx + s * 0.055, z = framed ? D + 0.02 : D;
    if (framed) [0.3, H / 2, H - 0.34].forEach(y => L.fit('rod', [0.007, 0.095, 'y'], [hx, y, D + 0.026], { tag: 'mount' }));
    else {
      L.fit('patch', [{ t }], [hx, lo, D], { r: [0, hingeRight ? Math.PI : 0, 0], leaf: i, tag: 'mount' });
      L.fit('patch', [{ t }], [hx, hi, D], { r: hingeRight ? [0, 0, Math.PI] : [Math.PI, 0, 0], leaf: i, tag: 'mount' });
      L.fit('rod', [0.03, 0.006, 'y'], [ax, 0.003, D], { tag: 'mount' });
    }
    L.doors.push({ kind: 'swing', x: ax, z, sign: hingeRight ? 1 : -1, max: 1.52, tip: [hingeRight ? a : b, 0, D], grip: [hingeRight ? a + 0.075 : b - 0.075, 1.05, D] });
  };
  const right = framed ? W - 0.034 : W - 0.006;
  if (dw && framed) L.box([0.032, up, 0.05], [W - 0.016, H / 2, D], pr);
  if (door === 'swing') swing(x0 + 0.005, right, true, 0);
  if (door === 'double') { const c = (x0 + right) / 2; swing(x0 + 0.005, c - 0.003, false, 0); swing(c + 0.003, right, true, 1); }
  if (door === 'sliding') {
    // runs in front of the fixed glass; when that is too narrow it slides over the wall instead
    const left = rest >= dw * 0.92, go = (left ? -1 : 1) * Math.min(dw, left ? rest - 0.02 : dw), a = x0 - 0.04, b = Math.min(W + 0.03, x0 + dw + 0.03);
    const ra = left ? Math.max(0.01, W - 2 * dw - 0.08) : x0 - 0.06, rb = left ? W + 0.04 : W + dw + 0.1, zr = D + 0.05, hs = framed ? 0.018 : 0.07, hx = left ? b - hs : a + hs,   // the handle sits on the closing edge
      zl = framed ? D + 0.062 : zr + 0.028;
    if (framed) {
      L.box([rb - ra, 0.075, 0.066], [(ra + rb) / 2, H - 0.0375, D + 0.06], { tag: 'track' });
      leafAt(a, b, zl, 0, { hi: H - 0.066, handleX: hx, twoSided: false });
    } else {
      const yw = H - 0.075, yr = yw - 0.045;
      L.fit('slideRail', [rb - ra], [(ra + rb) / 2, yr, zr], { fresh: true, tag: 'track' });
      const m = Math.max(2, Math.round((rb - ra) / 0.7));
      for (let i = 0; i < m; i++) { const x = ra + 0.08 + (rb - ra - 0.16) * i / (m - 1); if (x < rest - 0.05 || x > W + 0.02) L.fit('rod', [0.011, 0.04, 'z'], [x, yr, D + 0.026], { tag: 'track' }); }
      leafAt(a, b, zl, 0, { hi: H - 0.02, handleX: hx, twoSided: false });
      [a + 0.13, b - 0.13].forEach(x => ['wheel', 'body'].forEach(part => L.fit('roller', [{ t }], [x, yw, zr], { part, leaf: 0, spin: part === 'wheel' ? 0.03 : 0, tag: 'track' })));
    }
    L.fit('floorGuide', [{ t: framed ? 0.04 : t }], [left ? x0 - 0.015 : W + 0.01, 0, zl], { tag: 'track' });
    L.doors.push({ kind: 'slide', x: 0, z: 0, dx: go, tip: [left ? a : b, 0, zl], grip: [hx, 1.05, zl] });
  }
  // the glass sits in a wall: solid stub to the right and a bulkhead above, both a little behind the profile
  L.extra.push({ b: [W, OFF.W + 0.15, 0, OFF.RH, D - 0.12, D + 0.02], mat: 'plaster' });
  if (H < OFF.RH - 0.004) L.extra.push({ b: [-0.15, W, H, OFF.RH, D - 0.12, D + 0.02], mat: 'plaster' });
  const tx = Math.min(W / 2, 3.1), dx = x0 + dw / 2;
  L.keyAt = tx;
  L.cam = { tgt: [tx, 1.32, D], az: 0.32, pol: 1.4, dist: (thumb ? 2.4 : 2.9) + Math.min(W, 5) * 0.55, fit: 0.94 };
  L.dims = { w: [[0, 0.02, D + 0.2], [W, 0.02, D + 0.2]], h: [[Math.min(W + 0.14, OFF.W - 0.1), 0, D + 0.1], [Math.min(W + 0.14, OFF.W - 0.1), H, D + 0.1]] };
  const joint = [mw - (framed ? 0.02 : 0), 1.45, D];
  L.views = {
    edge: { tgt: joint, az: 0.86, pol: 1.45, dist: 1.05 },
    door: { tgt: [dw ? dx - 0.35 : tx, 1.25, D], az: 0.4, pol: 1.42, dist: dw ? 3.7 : L.cam.dist },
    size: { ...L.cam, fit: 0.84 },
    hw: { tgt: dw ? [x0 + 0.05, 1.3, D] : joint, az: 0.62, pol: 1.4, dist: 1.9 },
  };
  L.spot = { glass: [mw / 2, 1.75, D], edge: joint, hw: dw ? [x0, 1.05, D] : joint, door: L.doors[0]?.grip || [tx, 1.4, D] };
  return L;
}

const ROOM = { key: 'office', orbit: [-0.9, 0.9, 0.9, 1.62, 0.8, 9], box: [[0.2, 6.8], [0.4, 3.15], [3.6, 9.8]], prep: kit => OFFICE.officePrep(kit), build: kit => OFFICE.officeRoom(kit) };
export default { lights: ['niche', 'pend', 'sconces'], hw, fluted: true, layout, room: () => ROOM, defaults: { finish: 'black', t: 0.01, door: 'none' } };
