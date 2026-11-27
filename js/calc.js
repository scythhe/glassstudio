/* GLASS STUDIO — Buy / price calculator with live interactive glass preview */
document.addEventListener('DOMContentLoaded', () => {
  const { P, GLASS, MIRROR, defaults, quote, fromPrice, money } = GSP;
  const T = GS.T;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const NS = 'http://www.w3.org/2000/svg';

  let S = null;            // current state
  let step = 1;
  const ORDER = ['shower', 'partition', 'mirror', 'railing'];

  /* ---------------- step navigation ---------------- */
  function go(n, scroll = true) {
    step = n;
    document.body.classList.toggle("cfg-on", n === 2);
    $$('.bstep').forEach(el => {
      const on = +el.dataset.step === n;
      el.hidden = !on;
      if (on) { el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter'); }
    });
    $$('.stepi').forEach(el => {
      const i = +el.dataset.go;
      el.classList.toggle('on', i === n);
      el.classList.toggle('done', i < n);
      el.disabled = i > n && !(i === 2 && S);
    });
    $('.steps').style.setProperty('--sp', ((Math.min(n, 3) - 1) / 2).toFixed(2));
    if (scroll) GS.scrollTo ? GS.scrollTo('#buy-steps', { offset: -80 }) : null;
    if (n === 3) renderOrderSummary();
  }
  $$('.stepi').forEach(b => b.addEventListener('click', () => { if (!b.disabled) go(+b.dataset.go); }));

  /* ---------------- step 1: product picks ---------------- */
  $('#picks').innerHTML = ORDER.map((k, i) => {
    const p = P[k];
    const from = fromPrice(k);
    return `<button class="pick" data-p="${k}" style="--i:${i}">
      <span class="pick-ph"><img src="assets/img/${p.img}" alt=""></span>
      <span class="pick-body">
        <b>0${i + 1}</b>
        <strong>${T(p.ka, p.en)}</strong>
        <small>${T(p.en, p.ka)}</small>
        <em>${k === 'railing' ? T(`${money(from)}-დან / მ`, `from ${money(from)} / m`) : T(`${money(from)}-დან`, `from ${money(from)}`)}</em>
      </span>
      <span class="pick-go">${GS.ARROW}</span>
    </button>`;
  }).join('');
  $$('.pick').forEach(b => b.addEventListener('click', () => choose(b.dataset.p)));

  function choose(pk, preset = {}) {
    S = { ...defaults(pk), ...preset };
    disp = { w: S.w, h: S.h, d: S.d || 0, sc: null };
    renderControls();
    update(true);
    go(2);
  }

  /* ---------------- step 2: controls ---------------- */
  function renderControls() {
    const p = P[S.p];
    $('#cfgTitle').innerHTML = T(p.ka, p.en);
    $('#cfgImg').src = 'assets/img/' + p.img;
    let html = `<div class="ctrl-group"><h4>${T('ზომები', 'Dimensions')}</h4>`;
    p.dims.forEach(d => {
      const hide = d.when && !d.when(S);
      html += `<div class="dim" data-k="${d.k}" ${hide ? 'hidden' : ''}>
        <div class="dim-head"><label for="r-${d.k}">${T(d.ka, d.en)}</label><span>${d.min}–${d.max} ${T('სმ', 'cm')}</span></div>
        <div class="dim-row">
          <input id="r-${d.k}" type="range" min="${d.min}" max="${d.max}" step="1" value="${S[d.k]}" aria-label="${d.en}">
          <div class="numbox"><input type="number" min="${d.min}" max="${d.max}" value="${S[d.k]}" inputmode="numeric" aria-label="${d.en} cm"><span>${T('სმ', 'cm')}</span></div>
        </div></div>`;
    });
    html += `<p class="hint">${T('ან გადაათრიე ნიშნულები პრევიუზე', 'or drag the handles on the preview')}</p></div>`;
    p.opts.forEach(o => {
      html += `<div class="ctrl-group"><h4>${T(o.ka, o.en)}</h4><div class="seg ${o.type === 'swatch' ? 'seg-sw' : ''}" data-k="${o.k}">`;
      Object.entries(o.src).forEach(([v, c]) => {
        html += `<button type="button" data-v="${v}" aria-pressed="${S[o.k] === v}">${o.type === 'swatch' ? `<i style="background:${c.sw}"></i>` : ''}${T(c.ka, c.en)}</button>`;
      });
      html += `</div></div>`;
    });
    html += `<div class="ctrl-group"><h4>${T('დამატებითი', 'Extras')}</h4>`;
    p.extras.forEach(e => {
      html += `<label class="tgl"><input type="checkbox" data-k="${e.k}" ${S[e.k] ? 'checked' : ''}><span class="sw-ui"></span><span>${T(e.ka, e.en)}</span>${e.note ? `<small>${e.note}</small>` : ''}</label>`;
    });
    html += `</div>`;
    $('#ctrls').innerHTML = html;
    syncRanges();
  }

  const syncRanges = () => $$('#ctrls input[type=range]').forEach(r => r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100).toFixed(1) + '%'));

  function setDim(k, v, from) {
    const d = P[S.p].dims.find(x => x.k === k);
    v = Math.round(Math.max(d.min, Math.min(d.max, +v || d.min)));
    S[k] = v;
    const box = $(`.dim[data-k="${k}"]`);
    if (box) {
      if (from !== 'range') box.querySelector('input[type=range]').value = v;
      if (from !== 'num') box.querySelector('input[type=number]').value = v;
    }
    syncRanges();
    update();
  }

  $('#ctrls').addEventListener('input', (e) => {
    const t = e.target, box = t.closest('.dim');
    if (box && t.type === 'range') setDim(box.dataset.k, t.value, 'range');
    if (t.type === 'checkbox') { S[t.dataset.k] = t.checked; update(); }
  });
  $('#ctrls').addEventListener('change', (e) => {
    const t = e.target, box = t.closest('.dim');
    if (box && t.type === 'number') setDim(box.dataset.k, t.value);
  });
  $('#ctrls').addEventListener('keyup', (e) => {
    const t = e.target, box = t.closest('.dim');
    if (box && t.type === 'number' && e.key === 'Enter') setDim(box.dataset.k, t.value);
  });
  $('#ctrls').addEventListener('click', (e) => {
    const b = e.target.closest('.seg button');
    if (!b) return;
    const k = b.parentElement.dataset.k;
    S[k] = b.dataset.v;
    $$('button', b.parentElement).forEach(x => x.setAttribute('aria-pressed', x === b));
    P[S.p].dims.forEach(d => { if (d.when) $(`.dim[data-k="${d.k}"]`).hidden = !d.when(S); });
    stage.classList.remove('flash'); void stage.offsetWidth; stage.classList.add('flash');
    update();
  });

  /* ---------------- pricing UI ---------------- */
  let shownTotal = 0, totalAnim;
  function update(instant) {
    const q = quote(S);
    $('#lines').innerHTML = q.lines.map(l => `<li><span>${T(l.ka, l.en)}</span><b>${money(l.v)}</b></li>`).join('') +
      `<li class="disc"><span>${T('ონლაინ შეკვეთის ფასდაკლება −5%', 'Online order discount −5%')}</span><b>− ${money(q.disc)}</b></li>`;
    $('#monthly').innerHTML = T(`ან ${money(q.monthly)} / თვე · 12 თვე, 0%`, `or ${money(q.monthly)} / mo · 12 months, 0%`);
    $('#lead').innerHTML = T(`მონტაჟი ${P[S.p].lead} სამუშაო დღეში`, `Installed within ${P[S.p].lead} working days`);
    const tgt = q.total, start = instant ? tgt : shownTotal, t0 = performance.now();
    cancelAnimationFrame(totalAnim);
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / 650), e = 1 - Math.pow(1 - k, 3);
      shownTotal = start + (tgt - start) * e;
      $('#total').textContent = money(shownTotal);
      $('#mTotal').textContent = money(shownTotal);
      if (k < 1) totalAnim = requestAnimationFrame(tick);
    };
    totalAnim = requestAnimationFrame(tick);
    S._q = q;
    dirty = true;
  }

  /* ---------------- SVG preview ---------------- */
  const stage = $('#stage');
  const svg = $('#stageSvg');
  const geo = $('#geo'), anno = $('#anno'), glare = $('#glare');
  const VBW = 640, VBH = 440, F = 395;
  let disp = null, dirty = true, drag = null, scMoving = false;

  const fin = () => {
    const p = P[S.p];
    const o = p.opts.find(o => o.k === 'fin');
    if (o) return o.src[S.fin].c;
    if (S.p === 'mirror') return (p.opts[3].src[S.frame].c) || '#c9ccd0';
    return '#c9ccd0';
  };
  const glassFill = () => (S.p === 'mirror' ? MIRROR[S.tint].fill : GLASS[S.glass].fill);
  const gAttr = () => `fill="${glassFill()}" stroke="rgba(168,223,226,.75)" stroke-width="1.1"`;
  const R = (x, y, w, h, a = '') => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(0, w).toFixed(1)}" height="${Math.max(0, h).toFixed(1)}" ${a}/>`;
  const poly = (pts, a = '') => `<polygon points="${pts.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ')}" ${a}/>`;
  const edgeHi = (x, y, h) => `<line x1="${(x + 3).toFixed(1)}" y1="${(y + 4).toFixed(1)}" x2="${(x + 3).toFixed(1)}" y2="${(y + h - 4).toFixed(1)}" stroke="rgba(255,255,255,.35)" stroke-width=".8"/>`;

  function dimH(x1, x2, y, label) {
    return `<g class="dimln"><line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}"/><line x1="${x1}" y1="${y - 5}" x2="${x1}" y2="${y + 5}"/><line x1="${x2}" y1="${y - 5}" x2="${x2}" y2="${y + 5}"/>
      <rect x="${(x1 + x2) / 2 - 32}" y="${y - 10}" width="64" height="20" rx="10"/><text x="${(x1 + x2) / 2}" y="${y + 4}">${label}</text></g>`;
  }
  function dimV(x, y1, y2, label) {
    return `<g class="dimln"><line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}"/><line x1="${x - 5}" y1="${y1}" x2="${x + 5}" y2="${y1}"/><line x1="${x - 5}" y1="${y2}" x2="${x + 5}" y2="${y2}"/>
      <rect x="${x - 32}" y="${(y1 + y2) / 2 - 10}" width="64" height="20" rx="10"/><text x="${x}" y="${(y1 + y2) / 2 + 4}">${label}</text></g>`;
  }
  function handle(kind, x, y) {
    const ew = kind === 'w';
    return `<g class="hdl" data-h="${kind}" style="cursor:${ew ? 'ew-resize' : 'ns-resize'}"><circle cx="${x}" cy="${y}" r="16" fill="transparent"/><circle class="hdl-c" cx="${x}" cy="${y}" r="9"/>
      <path d="${ew ? `M${x - 3} ${y - 3}l-3 3 3 3M${x + 3} ${y - 3}l3 3-3 3` : `M${x - 3} ${y - 3}l3-3 3 3M${x - 3} ${y + 3}l3 3 3-3`}" fill="none" stroke="#a8dfe2" stroke-width="1.2"/></g>`;
  }
  function person(x, sc) {
    const s = sc;
    return `<g class="person" transform="translate(${x.toFixed(1)} ${F}) scale(${s.toFixed(3)})">
      <circle cx="0" cy="-163" r="11"/><rect x="-18" y="-148" width="36" height="64" rx="13"/>
      <rect x="-25" y="-144" width="8" height="58" rx="4"/><rect x="17" y="-144" width="8" height="58" rx="4"/>
      <rect x="-15" y="-90" width="13" height="90" rx="5"/><rect x="2" y="-90" width="13" height="90" rx="5"/></g>`;
  }
  const wall = (x, y, w, h) => R(x, y, w, h, 'fill="url(#wallG)"') +
    `<g stroke="rgba(255,255,255,.035)">${Array.from({ length: Math.floor(h / 26) }, (_, i) => `<line x1="${x}" x2="${x + w}" y1="${y + h - (i + 1) * 26}" y2="${y + h - (i + 1) * 26}"/>`).join('')}</g>`;

  function draw() {
    const p = S.p, c = fin();
    const W0 = disp.w, H0 = disp.h, D0 = disp.d;
    let out = '', clip = '', a = '';
    // bounding box in cm to fit
    let bw, bh, k = 0.55;
    if (p === 'shower') { bw = W0 + (S.cfg === 'corner' ? D0 * .5 : 0) + 60; bh = H0 + (S.cfg === 'corner' ? D0 * .32 : 0) + 25; }
    else if (p === 'partition') { bw = W0 + 70; bh = H0 + 10; }
    else if (p === 'mirror') { bw = Math.max(W0, 110) + 20; bh = H0 + 85 + 22 + 10; }
    else { bw = W0 + 60; bh = H0 + (S.place === 'stair' ? W0 * k : 18) + 10; }
    const target = Math.min(500 / bw, 345 / bh, 3.2);
    if (drag) disp.sc = drag.sc; else disp.sc = disp.sc == null ? target : disp.sc + (target - disp.sc) * .14;
    const sc = disp.sc;
    const W = W0 * sc, H = H0 * sc;
    let x0 = (VBW - (bw * sc)) / 2 + (p === "railing" && S.place === "stair" ? 60 * sc : 0);

    if (p === 'shower') {
      const corner = S.cfg === 'corner';
      const dx = corner ? -D0 * sc * .5 : 0, dy = corner ? -D0 * sc * .32 : 0;
      x0 += corner ? -dx : 0;
      const top = F - H;
      out += wall(x0 + dx - 14, top + dy - 22 * sc, W + 28, H + 22 * sc + (corner ? 0 : 0) - 0) ;
      if (corner) out += poly([[x0, F], [x0 + W, F], [x0 + W + dx, F + dy], [x0 + dx, F + dy]], 'fill="#141416" stroke="rgba(255,255,255,.08)"');
      // shower head + mixer on back wall
      const hx = x0 + W * .62 + dx, hy = top + dy + 14 * sc;
      out += `<g stroke="${c}" stroke-width="${Math.max(1.5, 1.6 * sc)}" fill="none" stroke-linecap="round"><path d="M${hx} ${F + dy - H * .42}V${hy}h${-14 * sc}"/></g>`;
      out += R(hx - 14 * sc - 12 * sc, hy, 24 * sc, 2.2 * sc, `fill="${c}"`);
      out += R(hx - 4 * sc, F + dy - H * .46, 8 * sc, 6 * sc, `fill="${c}" rx="2"`);
      out += `<g fill="rgba(232,179,123,.5)">${[0, 1, 2].map(i => `<circle cx="${hx - 26 * sc + 6 * sc * (i + 1)}" cy="${top + dy + 4 * sc}" r="${1.5 * sc}"/>`).join('')}</g>`;
      out += R(x0 - 10, F, W + 20, 4, 'fill="#1c1c1f"');
      const panels = [];
      if (corner) panels.push(['p', [[x0, F], [x0 + dx, F + dy], [x0 + dx, F + dy - H], [x0, top]]]);
      if (S.cfg === 'walkin') panels.push(['r', x0, top, W, H]);
      if (S.cfg === 'door') panels.push(['r', x0, top, W, H]);
      if (S.cfg === 'sliding') { panels.push(['r', x0, top, W * .55, H]); panels.push(['r', x0 + W * .45, top + 2, W * .55, H - 2]); }
      if (corner) { panels.push(['r', x0, top, W * .42, H]); panels.push(['r', x0 + W * .42 + 1.5, top, W * .58 - 1.5, H]); }
      panels.forEach(pn => {
        const shape = pn[0] === 'p' ? poly(pn[1], gAttr()) : R(pn[1], pn[2], pn[3], pn[4], gAttr());
        out += shape; clip += pn[0] === 'p' ? poly(pn[1]) : R(pn[1], pn[2], pn[3], pn[4]);
        if (pn[0] === 'r') out += edgeHi(pn[1], pn[2], pn[4]);
      });
      // hardware
      const hw = (x, y, w, h) => R(x, y, w, h, `fill="${c}" stroke="rgba(255,255,255,.25)" stroke-width=".5" rx="1"`);
      if (S.cfg === 'walkin') {
        out += hw(x0 - 3, top, 4, H);
        out += `<line x1="${x0 + W - 6}" y1="${top + 6}" x2="${x0 + W - 6 + 26 * sc}" y2="${top - 16 * sc}" stroke="${c}" stroke-width="${Math.max(1.5, 1.2 * sc)}"/>`;
      }
      if (S.cfg === 'door') {
        out += hw(x0 - 2, top + H * .12, 7 * sc, 9 * sc) + hw(x0 - 2, F - H * .12 - 9 * sc, 7 * sc, 9 * sc);
        out += hw(x0 + W - 9 * sc, top + H * .38, 2.2 * sc, 34 * sc);
      }
      if (S.cfg === 'sliding') {
        out += hw(x0 - 4, top - 5 * sc, W + 8, 3.2 * sc);
        [x0 + W * .08, x0 + W * .47, x0 + W * .53, x0 + W * .92].forEach(x => out += `<circle cx="${x}" cy="${top - 3.4 * sc}" r="${2.4 * sc}" fill="${c}" stroke="rgba(255,255,255,.3)" stroke-width=".5"/>`);
        out += hw(x0 + W * .5, top + H * .4, 2.2 * sc, 30 * sc);
      }
      if (corner) {
        out += hw(x0 + W * .42 - 3 * sc, top + H * .12, 7 * sc, 9 * sc) + hw(x0 + W * .42 - 3 * sc, F - H * .12 - 9 * sc, 7 * sc, 9 * sc);
        out += hw(x0 + W - 9 * sc, top + H * .38, 2.2 * sc, 34 * sc);
        out += `<line x1="${x0}" y1="${top}" x2="${x0 + W}" y2="${top}" stroke="${c}" stroke-width="1.4"/>`;
      }
      out += person(x0 + W + 40 * sc, sc);
      a += dimH(x0, x0 + W, F + 22, `${Math.round(W0)} ${GS.lang === 'ka' ? 'სმ' : 'cm'}`);
      a += dimV(x0 + (corner ? dx : 0) - 26, top + (corner ? dy : 0), F + (corner ? dy : 0), `${Math.round(H0)} ${GS.lang === 'ka' ? 'სმ' : 'cm'}`);
      if (corner) a += `<g class="dimln"><text x="${x0 + dx / 2 - 30}" y="${F + dy / 2 + 18}">${Math.round(D0)} ${GS.lang === 'ka' ? 'სმ' : 'cm'}</text></g>`;
      a += handle('w', x0 + W, top + H / 2) + handle('h', x0 + W / 2, top);
    }

    if (p === 'partition') {
      const top = F - H;
      out += R(0, top - 14, VBW, 14, 'fill="#141416"') + `<line x1="0" x2="${VBW}" y1="${top}" y2="${top}" stroke="rgba(255,255,255,.1)"/>`;
      out += wall(x0 - 20, top, W + 40, H);
      out += R(0, F, VBW, 4, 'fill="#1c1c1f"');
      const sys = S.sys, door = S.door;
      const doorW = door === 'none' ? 0 : door === 'double' ? 160 : 90;
      const rest = Math.max(0, W0 - doorW);
      const n = rest > 0 ? Math.max(1, Math.ceil(rest / 120)) : 0;
      const mods = [];
      for (let i = 0; i < n; i++) mods.push({ x: rest / n * i, w: rest / n, door: false });
      if (doorW) mods.push({ x: rest, w: Math.min(doorW, W0), door: true });
      const prof = sys === 'frameless' ? 2.5 : 4;
      mods.forEach(m => {
        const mx = x0 + m.x * sc, mw = m.w * sc;
        if (m.door && door === 'sliding') {
          out += R(mx + 2, top + 8 * sc, mw - 4, H - 8 * sc, gAttr()); clip += R(mx + 2, top + 8 * sc, mw - 4, H - 8 * sc);
          out += R(mx - mw * .4, top + 2 * sc, mw * 1.4, 3 * sc, `fill="${c}"`);
        } else if (m.door && door === 'double') {
          out += R(mx + 1, top + prof * sc, mw / 2 - 2, H - prof * sc * 2, gAttr()) + R(mx + mw / 2 + 1, top + prof * sc, mw / 2 - 2, H - prof * sc * 2, gAttr());
          clip += R(mx + 1, top, mw / 2 - 2, H) + R(mx + mw / 2 + 1, top, mw / 2 - 2, H);
        } else {
          out += R(mx + .8, top, mw - 1.6, H, gAttr()); clip += R(mx + .8, top, mw - 1.6, H);
          out += edgeHi(mx, top, H);
        }
        if (sys === 'loft' && !(m.door && door === 'sliding')) {
          const cols = Math.max(1, Math.round(m.w / 45));
          for (let j = 1; j < cols; j++) out += R(mx + mw / cols * j - 1.2 * sc / 2, top, 1.2 * sc, H, `fill="${c}"`);
          [.33, .66].forEach(f => out += R(mx, top + H * f, mw, 1.4 * sc, `fill="${c}"`));
        }
        if (sys !== 'frameless') out += R(mx - prof * sc / 2, top, prof * sc, H, `fill="${c}"`);
        if (m.door) {
          const hx = door === 'double' ? mx + mw / 2 : mx + mw - 10 * sc;
          out += R(hx - (door === 'double' ? 5 * sc : 0), top + H * .42, 2.2 * sc, 36 * sc, `fill="${c === '#141416' ? '#c9ccd0' : c}"`);
          if (door === 'double') out += R(hx + 3 * sc, top + H * .42, 2.2 * sc, 36 * sc, `fill="${c === '#141416' ? '#c9ccd0' : c}"`);
        }
      });
      if (sys !== 'frameless') out += R(x0 + W - prof * sc / 2, top, prof * sc, H, `fill="${c}"`);
      out += R(x0 - 1, top, W + 2, prof * sc, `fill="${c}"`) + R(x0 - 1, F - prof * sc, W + 2, prof * sc, `fill="${c}"`);
      out += person(Math.min(VBW - 30, x0 + W + 38 * sc), sc);
      a += dimH(x0, x0 + W, F + 22, `${Math.round(W0)} ${GS.lang === 'ka' ? 'სმ' : 'cm'}`);
      a += dimV(x0 - 26, top, F, `${Math.round(H0)} ${GS.lang === 'ka' ? 'სმ' : 'cm'}`);
      a += handle('w', x0 + W, top + H / 2) + handle('h', x0 + W / 2, top + 10);
    }

    if (p === 'mirror') {
      const cx = VBW / 2, ct = F - 85 * sc;
      out += wall(0, 0, VBW, F);
      out += R(0, F, VBW, 4, 'fill="#1c1c1f"');
      // vanity
      const vw = 100 * sc;
      out += R(cx - vw / 2, ct, vw, 85 * sc, 'fill="#111113" stroke="rgba(255,255,255,.08)"');
      out += R(cx - vw / 2 - 3, ct - 3 * sc, vw + 6, 3 * sc, 'fill="#2a2724"');
      out += `<rect x="${cx - 24 * sc}" y="${ct - 14 * sc}" width="${48 * sc}" height="${11 * sc}" rx="${4 * sc}" fill="#1a1a1c" stroke="rgba(255,255,255,.15)" stroke-width=".6"/>`;
      out += `<path d="M${cx + 15 * sc} ${ct - 14 * sc}v${-16 * sc}h${-10 * sc}" stroke="${S.frame === 'gold' ? '#c9a46c' : '#2b2b2e'}" stroke-width="${2.2 * sc}" fill="none"/>`;
      const mb = ct - 22 * sc, mt = mb - H, mx = cx - W / 2;
      let path;
      if (S.shape === 'rect') path = `M${mx} ${mt}h${W}v${H}h${-W}Z`;
      if (S.shape === 'rounded') { const r = Math.min(W, H) * .14; path = `M${mx + r} ${mt}h${W - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${H - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(W - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(H - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`; }
      if (S.shape === 'oval') path = `M${mx} ${mt + H / 2}a${W / 2} ${H / 2} 0 1 0 ${W} 0a${W / 2} ${H / 2} 0 1 0 ${-W} 0Z`;
      if (S.shape === 'arch') { const r = Math.min(W / 2, H); path = `M${mx} ${mb}V${mt + r}a${W / 2} ${r} 0 0 1 ${W} 0V${mb}Z`; }
      if (S.led) out += `<path d="${path}" fill="none" stroke="#f0b878" stroke-width="${7 * sc}" filter="url(#glow)" opacity=".95"/><path d="${path}" fill="none" stroke="#ffd9a8" stroke-width="${2 * sc}" filter="url(#glow2)"/>`;
      out += `<path d="${path}" fill="${glassFill()}" stroke="rgba(255,255,255,.35)" stroke-width=".8"/>`;
      clip += `<path d="${path}"/>`;
      // faint reflection of the room
      out += `<g clip-path="url(#gclip)" opacity=".5"><rect x="${mx + W * .58}" y="${mt}" width="${W * .1}" height="${H}" fill="rgba(255,255,255,.12)"/><rect x="${mx + W * .72}" y="${mt}" width="${W * .03}" height="${H}" fill="rgba(255,255,255,.08)"/></g>`;
      if (S.frame !== 'none') out += `<path d="${path}" fill="none" stroke="${fin()}" stroke-width="${2.4 * sc}"/>`;
      if (S.fog) out += `<g class="fog-ic" transform="translate(${mx + W - 16} ${mb - 16})"><circle r="9" fill="rgba(0,0,0,.4)"/><path d="M-4 3c0-3 3-3 3-6M1 3c0-3 3-3 3-6" stroke="#f0b878" fill="none"/></g>`;
      a += dimH(mx, mx + W, mb + 12, `${Math.round(W0)} ${GS.lang === 'ka' ? 'სმ' : 'cm'}`);
      a += dimV(mx - 26, mt, mb, `${Math.round(H0)} ${GS.lang === 'ka' ? 'სმ' : 'cm'}`);
      a += handle('w', mx + W, mt + H / 2) + handle('h', cx, mt);
    }

    if (p === 'railing') {
      const stair = S.place === 'stair';
      const kk = stair ? k : 0;
      const rise = W0 * kk * sc;
      const base = (x) => F - (x - x0) * kk;
      if (stair) {
        // stair body
        const steps = Math.max(3, Math.round(W0 / 28));
        const run = W / steps, rs = rise / steps;
        let d = `M${x0 - 10} ${F + 4}`;
        for (let i = 0; i < steps; i++) d += `H${x0 + run * i}V${F - rs * (i + 1)}`;
        d += `H${x0 + W + 30}V${F + 4}Z`;
        out += `<path d="${d}" fill="#18181a" stroke="rgba(255,255,255,.12)"/>`;
        for (let i = 0; i < steps; i++) out += `<circle cx="${x0 + run * i + run * .5}" cy="${F - rs * (i + 1) + 3}" r="1.6" fill="#f0b878" opacity=".85"/>`;
      } else {
        out += R(x0 - 14, F, W + 28, 16 * sc, 'fill="#18181a" stroke="rgba(255,255,255,.12)"');
        out += R(0, F + 16 * sc, VBW, VBH, 'fill="#0d0d0e"');
      }
      const n = Math.max(1, Math.ceil(W0 / 150));
      const pw = W / n;
      const lift = S.mount === 'spigot' ? 6 * sc : 0, drop = S.mount === 'standoff' ? 12 * sc : 0;
      for (let i = 0; i < n; i++) {
        const ax = x0 + pw * i + 1.5, bx = x0 + pw * (i + 1) - 1.5;
        const pts = [[ax, base(ax) + drop - lift], [bx, base(bx) + drop - lift], [bx, base(bx) - H + drop - lift], [ax, base(ax) - H + drop - lift]];
        out += poly(pts, gAttr()); clip += poly(pts);
        out += `<line x1="${ax + 3}" y1="${pts[3][1] + 4}" x2="${ax + 3}" y2="${pts[0][1] - 4}" stroke="rgba(255,255,255,.3)" stroke-width=".8"/>`;
        if (S.mount === 'standoff') [.2, .8].forEach(f => { const x = ax + (bx - ax) * f; out += `<circle cx="${x}" cy="${base(x) + drop - 6 * sc}" r="${3 * sc}" fill="${c}" stroke="rgba(255,255,255,.4)" stroke-width=".6"/>`; });
        if (S.mount === 'spigot') [.25, .75].forEach(f => { const x = ax + (bx - ax) * f; out += R(x - 2.5 * sc, base(x) - 18 * sc, 5 * sc, 18 * sc, `fill="${c}" stroke="rgba(255,255,255,.3)" stroke-width=".5"`); });
      }
      if (S.mount === 'channel') out += poly([[x0, base(x0)], [x0 + W, base(x0 + W)], [x0 + W, base(x0 + W) - 10 * sc], [x0, base(x0) - 10 * sc]], `fill="${c}" stroke="rgba(255,255,255,.25)" stroke-width=".5"`);
      if (S.rail !== 'none') {
        const off = S.rail === 'round' ? 9 * sc : 0, th = S.rail === 'round' ? 4.5 * sc : 3 * sc;
        const y0 = base(x0) - H + drop - lift - off, y1 = base(x0 + W) - H + drop - lift - off;
        out += `<line x1="${x0 - 4}" y1="${y0 + 4 * kk}" x2="${x0 + W + 4}" y2="${y1 - 4 * kk}" stroke="rgba(255,255,255,.35)" stroke-width="${th + 1.6}" stroke-linecap="round"/>`;
        out += `<line x1="${x0 - 4}" y1="${y0 + 4 * kk}" x2="${x0 + W + 4}" y2="${y1 - 4 * kk}" stroke="${c}" stroke-width="${th}" stroke-linecap="round"/>`;
        if (S.rail === 'round') for (let i = 0; i <= n; i++) { const x = x0 + pw * i; const yb = base(x) - H + drop - lift; out += `<line x1="${x}" y1="${yb}" x2="${x}" y2="${yb - off}" stroke="${c}" stroke-width="${1.4 * sc}"/>`; }
      }
      out += person(stair ? x0 - 34 * sc : x0 + W + 34 * sc, sc);
      a += dimH(x0, x0 + W, F + 26, `${(W0 / 100).toFixed(W0 % 100 ? 2 : 0)} ${GS.lang === 'ka' ? 'მ' : 'm'}`);
      const hx = x0 + W + 22;
      a += dimV(hx, base(x0 + W) - H - lift + drop, base(x0 + W) - lift + drop, `${Math.round(H0)} ${GS.lang === 'ka' ? 'სმ' : 'cm'}`);
      a += handle('w', x0 + W, base(x0 + W) - H / 2 + drop - lift) + handle('h', x0 + W / 2, base(x0 + W / 2) - H + drop - lift);
    }

    geo.innerHTML = out + `<clipPath id="gclip">${clip}</clipPath>`;
    anno.innerHTML = a;
    return !drag && Math.abs(target - sc) > .002;
  }

  // animation loop: ease displayed dims toward the state
  function frame() {
    if (S && disp) {
      let moving = false;
      ['w', 'h', 'd'].forEach(k => {
        const t = S[k] || 0;
        if (Math.abs(disp[k] - t) > .05) { disp[k] += (t - disp[k]) * .18; moving = true; } else disp[k] = t;
      });
      if (moving || dirty || scMoving) { scMoving = draw(); dirty = false; }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // pointer → viewBox coords
  const toVB = (e) => { const r = svg.getBoundingClientRect(); return { x: (e.clientX - r.left) * VBW / r.width, y: (e.clientY - r.top) * VBH / r.height }; };
  svg.addEventListener('pointerdown', (e) => {
    const h = e.target.closest('.hdl');
    if (!h) return;
    e.preventDefault();
    const pt = toVB(e);
    const k = h.dataset.h;
    drag = { k, sc: disp.sc, x: pt.x, y: pt.y, v: S[k] };
    stage.classList.add('dragging');
    svg.setPointerCapture(e.pointerId);
  });
  svg.addEventListener('pointermove', (e) => {
    const pt = toVB(e);
    glare.setAttribute('cx', pt.x); glare.setAttribute('cy', pt.y);
    if (!drag) return;
    const mult = drag.k === 'w' && S.p === 'mirror' ? 2 : 1;
    const dv = drag.k === 'w' ? (pt.x - drag.x) / drag.sc * mult : (drag.y - pt.y) / drag.sc * (S.p === 'mirror' ? 1 : 1);
    setDim(drag.k, drag.v + dv);
  });
  const end = () => { drag = null; stage.classList.remove('dragging'); };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
  stage.addEventListener('pointerenter', () => stage.classList.add('hover'));
  stage.addEventListener('pointerleave', () => stage.classList.remove('hover'));
  document.addEventListener('gs:lang', () => { dirty = true; if (step === 3) renderOrderSummary(); });

  $('#toOrder').addEventListener('click', () => go(3));
  $('#mToOrder').addEventListener('click', () => go(3));
  $('#backCfg').addEventListener('click', () => go(2));

  /* ---------------- step 3: order ---------------- */
  function cfgList() {
    const p = P[S.p];
    const rows = [];
    p.dims.forEach(d => { if (!d.when || d.when(S)) rows.push([T(d.ka, d.en), `${S[d.k]} ${T('სმ', 'cm')}`]); });
    p.opts.forEach(o => rows.push([T(o.ka, o.en), T(o.src[S[o.k]].ka, o.src[S[o.k]].en)]));
    p.extras.forEach(e => rows.push([T(e.ka, e.en), S[e.k] ? T('დიახ', 'Yes') : T('არა', 'No')]));
    return rows;
  }
  function renderOrderSummary() {
    const p = P[S.p], q = quote(S);
    $('#sumBox').innerHTML = `
      <div class="sum-head"><img src="assets/img/${p.img}" alt=""><div><span class="eyebrow">${T('თქვენი შეკვეთა', 'Your order')}</span><h3>${T(p.ka, p.en)}</h3></div></div>
      <dl>${cfgList().map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      <ul class="lines">${q.lines.map(l => `<li><span>${T(l.ka, l.en)}</span><b>${money(l.v)}</b></li>`).join('')}<li class="disc"><span>${T('ონლაინ ფასდაკლება −5%', 'Online discount −5%')}</span><b>− ${money(q.disc)}</b></li></ul>
      <div class="sum-total"><span>${T('სულ (დღგ-ს ჩათვლით)', 'Total (VAT incl.)')}</span><b>${money(q.total)}</b></div>
      <p class="muted small">${T('საბოლოო ფასი დასტურდება უფასო აზომვის შემდეგ.', 'Final price is confirmed after a free on-site measurement.')}</p>`;
  }

  $('#orderForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    if (!f.reportValidity()) return;
    const d = new Date();
    const id = `GS-${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${Math.floor(1000 + Math.random() * 9000)}`;
    // NOTE: no backend yet — connect this payload to email / CRM.
    const payload = { id, product: S.p, config: { ...S, _q: undefined }, total: quote(S).total, customer: Object.fromEntries(new FormData(f)) };
    console.info('Glass Studio order request', payload);
    $('#okId').textContent = id;
    $('#okTotal').textContent = money(payload.total);
    $('#okName').textContent = f.elements.name.value.split(' ')[0];
    go(4);
  });
  $('#again').addEventListener('click', () => { S = null; go(1); });

  /* ---------------- init: preselect from URL ---------------- */
  const qs = new URLSearchParams(location.search);
  const pk = qs.get('p');
  if (pk && P[pk]) {
    const preset = {};
    P[pk].opts.forEach(o => { const v = qs.get(o.k); if (v && o.src[v]) preset[o.k] = v; });
    P[pk].dims.forEach(d => { const v = +qs.get(d.k); if (v >= d.min && v <= d.max) preset[d.k] = v; });
    S = { ...defaults(pk), ...preset };
    disp = { w: S.w, h: S.h, d: S.d || 0, sc: null };
    renderControls(); update(true); go(2, false);
  } else go(1, false);
});
