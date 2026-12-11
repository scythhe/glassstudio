/* GLASS STUDIO — 3D shower builder: question flow, live 3D updates and price.
   PRICES BELOW ARE PLACEHOLDERS (GEL, VAT incl.) — replace with the real price list. */
import { ShowerStudio, TYPES, TYPE_SIZES } from './shower3d.js';

const T = (ka, en) => window.GS.T(ka, en);
const $ = (s) => document.querySelector(s);
const money = (n) => '₾ ' + Math.round(n).toLocaleString('en-US').replace(/,/g, ' ');

/* ---------------- catalogue of choices ---------------- */
export const TYPE_NAMES = {
  hinged:     ['ანჯამიანი', 'Hinged'],
  walkin:     ['Walk-in პანელი', 'Walk-in panel'],
  sliding:    ['გასაწევი', 'Sliding'],
  pivot:      ['პივოტური', 'Pivot'],
  ushape:     ['U-ფორმის', 'U-shaped'],
  niche:      ['ნიშაში განთავსებული', 'In-niche'],
  pentagon:   ['ხუთკუთხა', 'Pentagonal'],
  bathscreen: ['აბაზანის ტიხარი', 'Bath screen'],
};
const GLASS_TYPES = [
  { v: 'laminated', ka: 'ლამექსი', en: 'Laminated', dka: 'დაზიანების შემთხვევაში არ იმსხვრევა, მხოლოდ იბზარება.', den: 'If damaged it does not shatter — it only cracks.' },
  { v: 'tempered', ka: 'ნაწრთობი', en: 'Tempered', dka: 'დაზიანების შემთხვევაში მცირე ფრაგმენტებად იმსხვრევა.', den: 'If damaged it breaks into small, blunt fragments.' },
];
const COLORS = [
  { v: 'clear',  ka: 'გამჭვირვალე', en: 'Clear',  sw: 'linear-gradient(135deg,#e9f7f5,#9fcfc9)' },
  { v: 'black',  ka: 'შავი',        en: 'Black',  sw: 'linear-gradient(135deg,#55575a,#111213)' },
  { v: 'brown',  ka: 'ყავისფერი',   en: 'Brown',  sw: 'linear-gradient(135deg,#c09a75,#5a3a22)' },
  { v: 'satin',  ka: 'სატინა',      en: 'Satin',  sw: 'linear-gradient(135deg,#f6f8f8,#c3cacc)' },
  { v: 'green',  ka: 'მწვანე',      en: 'Green',  sw: 'linear-gradient(135deg,#bfe3cf,#2f6c4e)' },
  { v: 'fluted', ka: 'გოფრირებული', en: 'Fluted', sw: 'repeating-linear-gradient(90deg,#e6f1f0 0 3px,#a6bcbb 3px 6px)' },
  { v: 'blue',   ka: 'ლურჯი',       en: 'Blue',   sw: 'linear-gradient(135deg,#c2d6f2,#23508e)' },
  { v: 'white',  ka: 'თეთრი',       en: 'White',  sw: 'linear-gradient(135deg,#ffffff,#dcdcd8)' },
];
const THICK = [{ v: 6, ka: '6 მმ', en: '6 mm' }, { v: 8, ka: '8 მმ', en: '8 mm' }, { v: 10, ka: '10 მმ', en: '10 mm' }];
const FINISHES = [
  { v: 'chrome',   ka: 'ქრომი',              en: 'Chrome',         sw: 'linear-gradient(135deg,#ffffff,#9da1a6 55%,#e9ebee)' },
  { v: 'black',    ka: 'შავი მატოვი',        en: 'Matte black',    sw: 'linear-gradient(135deg,#3a3a3c,#0c0c0d)' },
  { v: 'gold',     ka: 'ოქროსფერი',          en: 'Gold',           sw: 'linear-gradient(135deg,#f3d9a4,#a67c3f)' },
  { v: 'silver',   ka: 'ვერცხლისფერი',       en: 'Silver',         sw: 'linear-gradient(135deg,#eceef0,#9b9fa4)' },
  { v: 'graphite', ka: 'გრაფიტი',            en: 'Graphite',       sw: 'linear-gradient(135deg,#7b7e83,#36383c)' },
  { v: 'nickel',   ka: 'ბრაშირებული ნიკელი', en: 'Brushed nickel', sw: 'repeating-linear-gradient(90deg,#d6d0c4 0 2px,#b4ad9f 2px 4px)' },
  { v: 'copper',   ka: 'სპილენძისფერი',      en: 'Copper',         sw: 'linear-gradient(135deg,#e6a57a,#8a4d2a)' },
];
const name = (list, v) => { const c = list.find(x => x.v === v); return c ? T(c.ka, c.en) : ''; };

/* ---------------- placeholder pricing ---------------- */
const PRICE = {
  glass: { tempered: { 6: 180, 8: 230, 10: 280 }, laminated: { 6: 260, 8: 320, 10: 390 } },      // per m²
  color: { clear: 0, black: 90, brown: 90, satin: 60, green: 80, fluted: 140, blue: 90, white: 70 }, // per m²
  hardware: { hinged: 420, walkin: 240, sliding: 690, pivot: 560, ushape: 820, niche: 480, pentagon: 760, bathscreen: 300 },
  finish: { chrome: 1, black: 1.15, gold: 1.35, silver: 1.05, graphite: 1.2, nickel: 1.25, copper: 1.3 },
  walkinProfile: 90,   // aluminium floor profile when no fittings are chosen
  install: { hinged: 220, walkin: 200, sliding: 240, pivot: 240, ushape: 280, niche: 220, pentagon: 280, bathscreen: 150 },
  minArea: 0.8,
};
function glassArea(type, w, h) {
  const D = 0.9;
  return { hinged: (w + D) * h, walkin: w * h, sliding: w * 1.1 * h + (D - 0.05) * h, pivot: (w + D) * h, ushape: (w + 2 * D) * h,
    niche: w * h, pentagon: (0.84 * w + Math.hypot(0.58 * w, 0.58 * w)) * h, bathscreen: w * h }[type];
}
function quote(s) {
  const w = s.w / 100, h = s.h / 100;
  const area = glassArea(s.type, w, h);
  const A = Math.max(area, PRICE.minArea);
  const lines = [];
  lines.push([T(`მინა: ${name(GLASS_TYPES, s.glassType)}, ${s.thickness} მმ · ${area.toFixed(2)} მ²`, `Glass: ${name(GLASS_TYPES, s.glassType)}, ${s.thickness} mm · ${area.toFixed(2)} m²`), A * PRICE.glass[s.glassType][s.thickness]]);
  if (PRICE.color[s.color]) lines.push([T(`ფერი: ${name(COLORS, s.color)}`, `Colour: ${name(COLORS, s.color)}`), A * PRICE.color[s.color]]);
  if (s.hw) lines.push([T(`ფურნიტურა: ${name(FINISHES, s.finish)}`, `Hardware: ${name(FINISHES, s.finish)}`), PRICE.hardware[s.type] * PRICE.finish[s.finish]]);
  else if (s.type === 'walkin') lines.push([T('ალუმინის იატაკის პროფილი', 'Aluminium floor profile'), PRICE.walkinProfile]);
  lines.push([T('მიტანა და მონტაჟი', 'Delivery & installation'), PRICE.install[s.type]]);
  const total = Math.round(lines.reduce((a, l) => a + l[1], 0) / 10) * 10;
  return { lines, total, area };
}

/* ---------------- question flow ---------------- */
const Q = {
  glassType: { ka: 'შეარჩიე სასურველი მინის ტიპი', en: 'Choose the glass type', list: GLASS_TYPES, kind: 'cards' },
  color:     { ka: 'შეარჩიე სასურველი მინის ფერი', en: 'Choose the glass colour', list: COLORS, kind: 'swatch' },
  thickness: { ka: 'შეარჩიე შუშის სისქე', en: 'Choose the glass thickness', list: THICK, kind: 'chips' },
  hw:        { ka: 'გსურთ ფურნიტურის დამატება?', en: 'Would you like to add hardware?', list: [{ v: true, ka: 'დიახ', en: 'Yes' }, { v: false, ka: 'არა', en: 'No' }], kind: 'chips' },
  finish:    { ka: 'შეარჩიე ფურნიტურის ფერი', en: 'Choose the hardware finish', list: FINISHES, kind: 'swatch' },
  size:      { ka: 'შეარჩიე შუშის ზომა', en: 'Choose the glass size', kind: 'size' },
};
// walk-in has its own flow; other types use the shared questions until their own are defined
const FLOWS = {
  walkin: ['glassType', 'color', 'thickness', 'hw', 'finish', 'size'],
  default: ['glassType', 'color', 'thickness', 'finish', 'size'],
};

/* ---------------- state ---------------- */
const params = new URLSearchParams(location.search);
const type = TYPES.includes(params.get('type')) ? params.get('type') : 'walkin';
const sz = TYPE_SIZES[type];
const S = { type, glassType: null, color: null, thickness: null, hw: type !== 'walkin' ? true : null, finish: null, w: sz.w[2], h: sz.h[2] };
const flow = () => (FLOWS[type] || FLOWS.default).filter(k => !(k === 'finish' && S.hw === false));
let step = 0;
let done = false;

$('#sbType').innerHTML = T(...TYPE_NAMES[type]);
document.title = `${TYPE_NAMES[type][0]} · 3D — Glass Studio`;

/* ---------------- 3D ---------------- */
let studio = null;
const stageEl = $('#sbStage');
try {
  studio = new ShowerStudio($('#sbCanvas'));
  studio.setType(type, true);
  studio.set({ glassP: 0, hwP: 0, look: 'clear', finish: 'chrome', t: 0.008 });
  studio.snap();
  studio.start();
  new ResizeObserver(() => studio.resize()).observe($('#sbCanvas'));
  requestAnimationFrame(() => $('#sbLoading').classList.add('gone'));
  studio.onFrame = placeDims;
} catch (e) {
  console.warn('3D unavailable', e);
  stageEl.classList.add('no3d');
  $('#sbLoading').innerHTML = T('3D ამ მოწყობილობაზე მიუწვდომელია — კითხვებს მაინც შეგიძლია უპასუხო.', '3D is not available on this device — you can still answer the questions.');
}

function apply3d(preview = {}) {
  if (!studio) return;
  const s = { ...S, ...preview };
  studio.set({
    glassP: s.glassType ? 1 : 0,
    look: s.color || 'clear',
    t: (s.thickness || 8) / 1000,
    hwP: s.hw && s.glassType ? 1 : 0,
    finish: s.finish || 'chrome',
    w: s.w / 100, h: s.h / 100,
  });
}

/* width/height labels pinned to the glass */
const dimW = $('#dimW'), dimH = $('#dimH');
function placeDims() {
  const p = studio.labelPoints();
  const show = !!S.glassType && p;
  stageEl.classList.toggle('dims-on', !!show);
  if (!show) return;
  const u = GS.lang === 'en' ? 'cm' : 'სმ';
  dimW.textContent = `${p.wv} ${u}`; dimH.textContent = `${p.hv} ${u}`;
  dimW.style.transform = `translate(${p.w.x}px, ${p.w.y}px) translate(-50%, -50%)`;
  dimH.style.transform = `translate(${p.h.x}px, ${p.h.y}px) translate(-50%, -50%)`;
}

/* ---------------- UI ---------------- */
const qEl = $('#sbQ'), next = $('#sbNext'), prev = $('#sbPrev');

function chips() {
  const out = [];
  if (S.glassType) out.push(name(GLASS_TYPES, S.glassType));
  if (S.color) out.push(name(COLORS, S.color));
  if (S.thickness) out.push(T(`${S.thickness} მმ`, `${S.thickness} mm`));
  if (S.hw === false && type === 'walkin') out.push(T('ფურნიტურის გარეშე', 'No hardware'));
  if (S.finish) out.push(name(FINISHES, S.finish));
  $('#sbChips').innerHTML = out.map(c => `<span class="glass">${c}</span>`).join('');
}

function progress() {
  const f = flow(), n = f.length + 1, i = done ? n : step + 1;
  $('#sbStep').innerHTML = `${String(i).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
  $('#sbBar').style.width = (i / n * 100) + '%';
  prev.style.visibility = step === 0 && !done ? 'hidden' : 'visible';
}

function render() {
  progress(); chips();
  if (done) return renderResult();
  const key = flow()[step], q = Q[key];
  let body = '';
  if (q.kind === 'size') {
    body = `<div class="sb-size">${['w', 'h'].map(k => {
      const [mn, mx] = sz[k];
      const lab = k === 'w' ? T('სიგანე', 'Width') : T('სიმაღლე', 'Height');
      return `<div class="dim" data-k="${k}">
        <div class="dim-head"><label for="r-${k}">${lab}</label><span>${mn}–${mx} ${T('სმ', 'cm')}</span></div>
        <div class="dim-row">
          <input id="r-${k}" type="range" min="${mn}" max="${mx}" step="1" value="${S[k]}">
          <div class="numbox"><input type="number" min="${mn}" max="${mx}" value="${S[k]}" inputmode="numeric" aria-label="${k === "w" ? "Width (cm)" : "Height (cm)"}"><span>${T('სმ', 'cm')}</span></div>
        </div></div>`;
    }).join('')}<p class="hint">${T('ზომა იცვლება 3D-ში რეალურ დროში.', 'The size updates live in 3D.')}</p></div>`;
  } else {
    body = `<div class="sb-choices k-${q.kind}">${q.list.map((c, i) => {
      const on = S[key] === c.v;
      return `<button type="button" class="sb-c" data-v="${String(c.v)}" aria-pressed="${on}" style="--i:${i}">
        ${c.sw ? `<i class="sw" style="background:${c.sw}"></i>` : ''}
        <strong>${T(c.ka, c.en)}</strong>
        ${c.dka ? `<small>${T(c.dka, c.den)}</small>` : ''}
        ${key === 'glassType' ? `<span class="gt-ico gt-${c.v}"></span>` : ''}
      </button>`;
    }).join('')}</div>`;
  }
  qEl.innerHTML = `<span class="eyebrow">${T('კითხვა', 'Question')} ${step + 1}</span><h2 class="h-m">${T(q.ka, q.en)}</h2>${body}`;
  qEl.classList.remove('in'); void qEl.offsetWidth; qEl.classList.add('in');

  next.hidden = q.kind !== 'size';
  next.innerHTML = T('ფასის გამოთვლა →', 'Calculate price →');
  if (q.kind === 'size') bindSize();
  else bindChoices(key, q);
}

function parseV(key, raw) { return key === 'thickness' ? +raw : key === 'hw' ? raw === 'true' : raw; }

function bindChoices(key, q) {
  qEl.querySelectorAll('.sb-c').forEach(b => {
    const v = parseV(key, b.dataset.v);
    b.addEventListener('pointerenter', () => apply3d({ [key]: v, ...(key === 'hw' && v ? {} : {}) }));
    b.addEventListener('pointerleave', () => apply3d());
    b.addEventListener('click', () => {
      S[key] = v;
      if (key === 'hw' && !v) S.finish = null;
      qEl.querySelectorAll('.sb-c').forEach(x => x.setAttribute('aria-pressed', x === b));
      apply3d(); chips();
      clearTimeout(bindChoices.t);
      bindChoices.t = setTimeout(() => { step = Math.min(step + 1, flow().length - 1); render(); }, 520);
    });
  });
}

function bindSize() {
  const sync = () => qEl.querySelectorAll('input[type=range]').forEach(r => r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100).toFixed(1) + '%'));
  const setDim = (k, v, from) => {
    const [mn, mx] = sz[k];
    v = Math.round(Math.max(mn, Math.min(mx, +v || mn)));
    S[k] = v;
    const box = qEl.querySelector(`.dim[data-k="${k}"]`);
    if (from !== 'range') box.querySelector('input[type=range]').value = v;
    if (from !== 'num') box.querySelector('input[type=number]').value = v;
    sync(); apply3d();
  };
  qEl.querySelectorAll('.dim').forEach(box => {
    const k = box.dataset.k;
    box.querySelector('input[type=range]').addEventListener('input', e => setDim(k, e.target.value, 'range'));
    const num = box.querySelector('input[type=number]');
    num.addEventListener('change', e => setDim(k, e.target.value, 'num'));
    num.addEventListener('keyup', e => { if (e.key === 'Enter') setDim(k, e.target.value, 'num'); });
  });
  sync();
}

next.addEventListener('click', () => { done = true; render(); });
prev.addEventListener('click', () => {
  if (done) { done = false; step = flow().length - 1; }
  else step = Math.max(0, step - 1);
  render();
});

/* ---------------- result ---------------- */
function renderResult() {
  const q = quote(S);
  next.hidden = true;
  const rows = [
    [T('ტიპი', 'Type'), T(...TYPE_NAMES[type])],
    [T('მინის ტიპი', 'Glass type'), name(GLASS_TYPES, S.glassType)],
    [T('ფერი', 'Colour'), name(COLORS, S.color)],
    [T('სისქე', 'Thickness'), T(`${S.thickness} მმ`, `${S.thickness} mm`)],
    [T('ფურნიტურა', 'Hardware'), S.hw ? name(FINISHES, S.finish) : T('არა', 'No')],
    [T('ზომა', 'Size'), `${S.w} × ${S.h} ${T('სმ', 'cm')}`],
  ];
  qEl.innerHTML = `
    <span class="eyebrow">${T('შენი საშხაპე', 'Your shower')}</span>
    <h2 class="h-m">${T('სულ ღირებულება', 'Total price')}</h2>
    <div class="sb-total"><b id="sbTotal"></b><i class="caret"></i></div>
    <p class="muted small">${T('დღგ-ს ჩათვლით · საბოლოო ფასი დასტურდება უფასო აზომვის შემდეგ.', 'VAT included · final price confirmed after a free measurement.')}</p>
    <dl class="sb-sum">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    <ul class="lines">${q.lines.map(([l, v]) => `<li><span>${l}</span><b>${money(v)}</b></li>`).join('')}</ul>
    <form class="sb-order" id="sbOrder" novalidate>
      <div class="fld"><label for="so-n">${T('სახელი', 'Name')}</label><input id="so-n" name="name" required autocomplete="name"></div>
      <div class="fld"><label for="so-p">${T('ტელეფონი', 'Phone')}</label><input id="so-p" name="phone" type="tel" required autocomplete="tel"></div>
      <button class="btn btn-solid" type="submit">${T('შეკვეთა', 'Order')}</button>
    </form>
    <div class="sb-again"><button type="button" class="link" id="sbRestart">${T('თავიდან დაწყება', 'Start over')}</button><a class="link" href="products.html#shower">${T('სხვა ტიპი', 'Another type')}</a></div>`;
  qEl.classList.remove('in'); void qEl.offsetWidth; qEl.classList.add('in');

  // type the price out
  const txt = money(q.total), el = $('#sbTotal');
  let i = 0;
  clearInterval(renderResult.t);
  renderResult.t = setInterval(() => { el.textContent = txt.slice(0, ++i); if (i >= txt.length) clearInterval(renderResult.t); }, 85);

  $('#sbRestart').addEventListener('click', () => {
    Object.assign(S, { glassType: null, color: null, thickness: null, hw: type !== 'walkin' ? true : null, finish: null, w: sz.w[2], h: sz.h[2] });
    done = false; step = 0; apply3d(); render();
  });
  $('#sbOrder').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    if (!f.reportValidity()) return;
    // NOTE: no backend yet — connect this payload to email / CRM.
    console.info('Glass Studio shower order', { ...S, total: q.total, customer: Object.fromEntries(new FormData(f)) });
    f.outerHTML = `<p class="sb-ok">${T('მადლობა! მენეჯერი დაგიკავშირდებათ 1 სამუშაო საათში.', 'Thank you! A manager will call you within one business hour.')}</p>`;
  });
}

document.addEventListener('gs:lang', () => { render(); });
apply3d();
render();
