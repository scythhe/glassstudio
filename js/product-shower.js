/* GLASS STUDIO — shower cabins: what the 3D studio builds for the current choices. Metres; back wall z = 0,
   left wall x = 0. Positions on a door leaf are given for the closed door. */
import { sheet } from './studio3d.js';
import * as hw from './hardware3d.js';
import * as BATH from './scene-bath.js';

const P2 = Math.PI / 2, RH = 2.65, Y0 = 0.008;           // glass stands on a thin seal above the floor
const TUB = { w: 1.7, d: 0.76, h: 0.556 };
const SIDE = ['hinged', 'sliding', 'pivot', 'ushape'];    // cabins with a side pane, its length is d.l
const HEAD = { hinged: 0.45, sliding: 0.7, pivot: 0.5, ushape: 0.97, niche: 0.55, pentagon: 0.45, walkin: 0.48, bathscreen: 0.36 };   // where the shower column hangs

function layout(d, { thumb }) {
  const L = sheet(Y0), W = d.w, H = d.h, t = d.tt, type = d.type, D = SIDE.includes(type) ? d.l : 0.9;
  const yb = type === 'bathscreen' ? TUB.h + 0.01 : Y0, top = yb + H, gy = yb + (type === 'bathscreen' ? H * 0.5 : 1.05);
  const px = (a, b, z, leaf) => L.pane(b - a, H, (a + b) / 2, z, 0, yb, leaf);       // pane along x
  const pz = (a, b, x, leaf) => L.pane(b - a, H, x, (a + b) / 2, P2, yb, leaf);      // pane along z
  const ys = [yb + 0.28, top - 0.28];
  const wallClamps = (x, z, ry) => ys.forEach(y => L.fit('clampWall', [{ t }], [x, y, z], { r: [0, ry, 0], tag: 'mount' }));
  const hinges = (x, z, mode, ry = 0, leafRy = ry) => ys.forEach(y => {
    L.fit('hinge', [{ t, mode }], [x, y, z], { part: 'fixed', r: [0, ry, 0], tag: 'mount' });
    L.fit('hinge', [{ t, mode }], [x, y, z], { part: 'leaf', r: [0, leafRy, 0], leaf: 0, tag: 'mount' });
  });
  const pull = (x, z, ry = 0) => L.fit('pull', [{ t }], [x, gy, z], { r: [0, ry, 0], leaf: 0, tag: 'handle' });
  const stay = (len, p, ry = 0) => L.fit('stay', [len, { t }], p, { r: [0, ry, 0], fresh: true, tag: 'mount' });
  const side = (x) => { pz(0.003, D - t / 2 - 0.004, x); wallClamps(x, 0, -P2); };  // fixed side pane, stops behind the front
  let f, corner, az = 0.55;

  if (type === 'walkin') {
    const X = 0.95, bz = Math.min(W - 0.12, W * 0.78);
    L.main = pz(0.003, W, X);
    wallClamps(X, 0, -P2); stay(X, [0, top, bz]);
    L.extra.push({ b: [X - 0.015, X + 0.015, 0, 0.026, 0, W], mat: 'alu', floor: true });   // floor profile when no fittings are chosen
    f = { x: 0.5, z: W / 2, w: 1.1, d: W }; az = 0.66; corner = [X, top, W];
    L.spot.hw = [X, top, bz]; L.spot.base = [X + 0.01, 0.02, W * 0.62];
    L.dims = { w: [[X + 0.12, 0.012, 0], [X + 0.12, 0.012, W]], h: [[X, yb, W + 0.09], [X, top, W + 0.09]] };
  }
  if (type === 'hinged') {
    L.main = px(0.024, W + t / 2, D, 0); side(W);
    hinges(0.018, D, 'wall'); pull(W - 0.09, D); stay(W, [0, top, D - 0.16]);
    L.doors.push({ kind: 'swing', x: 0.018, z: D, sign: -1, max: 1.43, tip: [W, 0, D], grip: [W - 0.09, gy, D] });
  }
  if (type === 'sliding') {
    // the right pane hangs on a flat track in front of the fixed left pane
    const zf = D - 0.024, pw = W * 0.52, x1 = W - pw, zl = D + 0.028, yw = top - 0.06, yr = yw - 0.045, go = x1 - 0.03;
    px(0.003, pw, zf); f = { x: W / 2, z: zf / 2, w: W, d: zf };
    L.main = L.pane(pw + t / 2, H - 0.006, x1 + (pw + t / 2) / 2, zl, 0, 0.014, 0);
    L.pane(zl - t / 2 - 0.007, H, W, 0.003 + (zl - t / 2 - 0.007) / 2, P2); wallClamps(W, 0, -P2); wallClamps(0, D - 0.024, 0);
    L.fit('slideRail', [W - 0.014], [W / 2 - 0.004, yr, D], { fresh: true, tag: 'track' });
    L.fit('bar', [0.012, 0.055, 0.05], [0.006, yr, D], { tag: 'track' });
    L.fit('rod', [0.02, 0.012, 'x'], [W + t / 2 + 0.006, yr, D], { tag: 'track' });
    [0.1, pw - 0.1].forEach(x => { L.fit('rod', [0.011, 0.03, 'z'], [x, yr, D - 0.018], { tag: 'track' }); L.fit('rod', [0.019, 0.006, 'z'], [x, yr, D - 0.024 - t / 2 - 0.003], { tag: 'track' }); });
    [x1 + 0.1, W - 0.1].forEach(x => {
      L.fit('roller', [{ t }], [x, yw, D], { part: 'wheel', leaf: 0, spin: 0.03, tag: 'track' });
      L.fit('roller', [{ t }], [x, yw, D], { part: 'body', leaf: 0, tag: 'track' });
    });
    L.fit('floorGuide', [{ t }], [W * 0.5, 0, zl], { tag: 'track' });
    L.slidePull(W - 0.09, gy, zl, t, 0);
    L.doors.push({ kind: 'slide', x: 0, z: 0, dx: -go, tip: [x1, 0, zl], grip: [W - 0.09, gy, zl] });
  }
  if (type === 'pivot') {
    // the door turns about an axis inside its own width, held by a slim header
    const fw = W * 0.36, ax = fw + 0.09;
    px(0.003, fw, D); wallClamps(0, D, 0);
    L.main = L.pane(W + t / 2 - fw - 0.004, H - 0.004, (W + t / 2 + fw + 0.004) / 2, D, 0, 0.012, 0); side(W);
    L.box([W + 0.006, 0.026, 0.022], [W / 2 + 0.003, top + 0.017, D], { tag: 'mount' });
    [[0, 0], [top + 0.004, Math.PI]].forEach(([y, rz]) => ['fixed', 'leaf'].forEach(part => L.fit('pivot', [{ t }], [ax, y, D], { part, r: [0, 0, rz], leaf: part === 'leaf' ? 0 : -1, tag: 'mount' })));
    pull(W - 0.09, D);
    L.doors.push({ kind: 'swing', x: ax, z: D, sign: -1, max: 1.5, tip: [W, 0, D], grip: [W - 0.09, gy, D] });
  }
  if (type === 'ushape') {
    const x0 = 0.42, xh = x0 + W * 0.38, x1 = x0 + W;
    side(x0); side(x1);
    px(x0 - t / 2, xh - 0.006, D);
    L.main = px(xh + 0.006, x1 + t / 2, D, 0);
    hinges(xh, D, 'glass'); pull(x1 - 0.09, D);
    ys.forEach(y => L.fit('clampCorner', [{ t }], [x0, y, D], { r: [0, -P2, 0], tag: 'mount' }));
    L.fit('rod', [0.0095, W, 'x'], [x0 + W / 2, top + 0.004, D - 0.16], { fresh: true, tag: 'mount' });
    [x0, x1].forEach(x => L.fit('bar', [0.034, 0.05, 0.036], [x, top - 0.002, D - 0.16], { tag: 'mount' }));
    f = { x: x0 + W / 2, z: D / 2, w: W, d: D }; corner = [x1, top, D];
    L.doors.push({ kind: 'swing', x: xh, z: D, sign: -1, max: 1.55, tip: [x1, 0, D], grip: [x1 - 0.09, gy, D] });
    L.dims = { w: [[x0, 0.012, D + 0.12], [x1, 0.012, D + 0.12]], h: [[x1 + 0.09, yb, D], [x1 + 0.09, top, D]] };
  }
  if (type === 'niche') {
    // between two walls: fixed pane on the left wall, door hinged on the right one
    const fw = W * 0.42, ax = W - 0.015;
    L.extra.push({ b: [W + 0.003, W + 0.16, 0, RH, 0, D + 0.08], mat: 'stoneWall' });
    px(0.003, fw, D); wallClamps(0, D, 0); stay(D, [fw * 0.62, top, 0], -P2);
    L.main = px(fw + 0.005, ax - 0.006, D, 0);
    hinges(ax, D, 'wall', Math.PI); pull(fw + 0.095, D);
    corner = [fw, top, D];
    L.doors.push({ kind: 'swing', x: ax, z: D, sign: 1, max: 1.5, tip: [fw, 0, D], grip: [fw + 0.095, gy, D] });
    L.dims = { w: [[0, 0.012, D + 0.12], [W, 0.012, D + 0.12]], h: [[fw, yb, D + 0.09], [fw, top, D + 0.09]] };
  }
  if (type === 'pentagon') {
    // two short panes on the walls, the door across the corner, tied together by a header
    const a = W * 0.42, th = Math.PI / 4, ax = a + 0.006, len = Math.hypot(W - ax, W - a) - 0.012, dir = [Math.cos(th), -Math.sin(th)];
    px(0.003, a, W); wallClamps(0, W, 0); pz(0.003, a, W); wallClamps(W, 0, -P2);
    const at = s => [ax + dir[0] * s, W + dir[1] * s], mid = at(0.006 + (len - 0.006) / 2), g = at(len - 0.09);
    L.main = L.pane(len - 0.006, H - 0.004, mid[0], mid[1], th, yb, 0);
    hinges(ax, W, 'glass', 0, th); L.fit('pull', [{ t }], [g[0], gy, g[1]], { r: [0, th, 0], leaf: 0, tag: 'handle' });
    const hy = top + 0.013, hd = Math.hypot(W - a, W - a);
    L.box([a + 0.008, 0.024, 0.02], [a / 2, hy, W], { tag: 'mount' });
    L.box([a + 0.008, 0.024, 0.02], [W, hy, a / 2], { r: [0, P2, 0], tag: 'mount' });
    L.box([hd, 0.024, 0.02], [(a + W) / 2, hy, (a + W) / 2], { r: [0, th, 0], tag: 'mount' });
    [[a, W], [W, a]].forEach(([x, z]) => L.fit('rod', [0.0145, 0.027, 'y'], [x, hy, z], { tag: 'mount' }));
    f = { x: W / 2, z: W / 2, w: W, d: W, cut: a + W }; corner = [W, top, a];
    L.doors.push({ kind: 'swing', x: ax, z: W, sign: -1, max: 1.6, tip: [W, 0, a], grip: [g[0], gy, g[1]] });
    L.dims = { w: [[0, 0.012, W + 0.14], [W, 0.012, W + 0.14]], h: [[a - 0.04, yb, W + 0.08], [a - 0.04, top, W + 0.08]] };
  }
  if (type === 'bathscreen') {
    // stands on the outer rim of the tub and folds out from the left wall
    const z = TUB.d - 0.03;
    L.keep = [[0, 0, TUB.d], [TUB.w, 0, TUB.d], [TUB.w, TUB.h, 0]];
    L.main = px(0.024, W, z, 0);
    hinges(0.018, z, 'wall');
    f = { x: 0.85, z: 0.4, w: 1.7, d: TUB.d }; corner = [W, top, z]; az = 0.62;
    L.spot.hw = [0.05, ys[1], z];
    L.doors.push({ kind: 'swing', x: 0.018, z, sign: -1, max: 1.4, tip: [W, yb, z], grip: [W - 0.03, gy, z] });
    L.dims = { w: [[0, top + 0.07, z], [W, top + 0.07, z]], h: [[W + 0.09, yb, z], [W + 0.09, top, z]] };
  }

  f = f || { x: W / 2, z: D / 2, w: W, d: D }; if (type !== 'bathscreen') L.span = { foot: f };   // wet floor and drain follow the cabin
  corner = corner || [W, top, D];
  L.dims ??= { w: [[0, 0.012, D + 0.12], [W, 0.012, D + 0.12]], h: [[W + 0.09, yb, D + 0.02], [W + 0.09, top, D + 0.02]] };
  if (SIDE.includes(type)) L.dims = { l: [[corner[0] + 0.14, 0.012, 0], [corner[0] + 0.14, 0.012, D]], ...L.dims };
  const size = Math.max(f.w, f.d, H * 0.85), tgt = [f.x, Math.min(1.25, yb + H * 0.52), f.z * 0.9];
  const dist = thumb ? 1.75 + size * 0.95 : 2.35 + size * 1.05, grip = L.doors[0]?.grip || [corner[0], gy, corner[2]];
  // fit: the engine steps back until the whole cabin, open door included, fills at most this share of the picture
  L.cam = { tgt, az, pol: 1.24, dist, fit: 0.86 };
  L.views = {
    glass: { ...L.cam, dist: dist * 0.88, fit: 0.94 },
    edge: { tgt: [corner[0] - 0.05, corner[1] - 0.1, corner[2] - 0.02], az: az + 0.3, pol: 1.02, dist: 1 },
    hw: { tgt: [(grip[0] + f.x) / 2, type === 'walkin' ? top - 0.35 : 1.25, (grip[2] + corner[2]) / 2], az: az - 0.08, pol: 1.36, dist: 1.75 },
    door: { ...L.cam, dist: dist * 1.04 },
    size: { ...L.cam, dist: dist * 1.06, fit: 0.78 },
  };
  const mp = L.glass[L.main];
  L.spot = { glass: [mp.cx, yb + H * 0.7, mp.cz], edge: corner, hw: grip, door: grip, ...L.spot };
  return L;
}

export default {
  lights: ['niche'], hw, fluted: true, layout,
  defaults: { finish: 'chrome', t: 0.008 },
  room({ type }) {
    const o = { head: HEAD[type], tub: type === 'bathscreen' };
    return {
      key: 'bath:' + type, orbit: [-0.35, 1.35, 0.75, 1.62, 0.7, 4.8], box: [[0.12, 3.18], [0.35, 2.53], [0.3, 4.48]],
      prep: kit => BATH.bathPrep(kit, o), build: kit => BATH.bathRoom(kit, o), span: (kit, s) => BATH.bathSpan(kit, s),
    };
  },
};
