/* GLASS STUDIO — 3D builder: the questions, what every answer does to the model, and the price.
   The page works before any 3D arrives: questions first, a picture of the type on the stage, then the model fades in.
   Shower / partition glass and shower hardware use the real price list (prices.js, HARDWARE); every other price is
   still a PLACEHOLDER (GEL, VAT incl.). Names and size limits live in catalog.js, card drawings in choice-art.js. */
import { PRODUCT_NAMES, TYPE_NAMES, TYPES, sizeRange, RAIL_T } from './catalog.js';
import { GLASS_PRICE } from './prices.js';
import { art } from './choice-art.js';

const T = (ka, en) => window.GS.T(ka, en);
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const money = (n) => '₾ ' + Math.round(n).toLocaleString('en-US').replace(/,/g, ' ');
const CM = T('სმ', 'cm');

/* files of the 3D view, fetched together as soon as the questions are on the page */
const PARTS = {
  all: ['studio3d', 'post3d', 'materials3d', 'glass3d', 'props-base', 'props-green'],
  shower: ['product-shower', 'hardware3d', 'scene-bath', 'room-kit'],
  partition: ['product-partition', 'hardware3d', 'scene-office', 'props-office'],
  mirror: ['product-mirror', 'scene-vanity', 'room-kit'],
  railing: ['product-railing', 'hardware3d', 'scene-stair', 'props-lamps'],
};

/* ---------------- what is being built ---------------- */
const params = new URLSearchParams(location.search);
const product = Object.keys(TYPES).includes(params.get('product')) ? params.get('product') : 'shower';
const type = TYPES[product].includes(params.get('type')) ? params.get('type') : (product === 'shower' ? 'walkin' : TYPES[product][0]);

/* ---------------- choices ---------------- */
const SW = (a, b) => `linear-gradient(135deg,${a},${b})`;
const GLASS_TYPES = [
  { v: 'laminated', ka: 'ლამექსი', en: 'Laminated', dka: 'დაზიანების შემთხვევაში არ იმსხვრევა, მხოლოდ იბზარება.', den: 'If damaged it does not shatter — it only cracks.' },
  { v: 'tempered', ka: 'ნაწრთობი', en: 'Tempered', dka: 'დაზიანების შემთხვევაში მცირე ფრაგმენტებად იმსხვრევა.', den: 'If damaged it breaks into small, blunt fragments.' },
];
const SURFACES = [
  { v: 'smooth', ka: 'გლუვი მინა', en: 'Smooth glass', dka: 'ერთგვაროვანი ზედაპირი', den: 'Uniform surface' },
  { v: 'fluted', ka: 'გოფრირებული მინა', en: 'Fluted glass', dka: 'ტექსტურირებული ზედაპირი', den: 'Textured surface' },
];
const COLORS = [
  { v: 'clear', ka: 'გამჭვირვალე', en: 'Clear', sw: SW('#e9f7f5', '#9fcfc9') },
  { v: 'black', ka: 'შავი', en: 'Black', sw: SW('#55575a', '#111213') },
  { v: 'brown', ka: 'ყავისფერი', en: 'Brown', sw: SW('#c09a75', '#5a3a22') },
  { v: 'satin', ka: 'სატინა', en: 'Satin', sw: SW('#f6f8f8', '#c3cacc') },
  { v: 'green', ka: 'მწვანე', en: 'Green', sw: SW('#bfe3cf', '#2f6c4e') },
  { v: 'blue', ka: 'ლურჯი', en: 'Blue', sw: SW('#c2d6f2', '#23508e') },
  { v: 'white', ka: 'თეთრი', en: 'White', sw: SW('#ffffff', '#dcdcd8') },
];
const FINISHES = [
  { v: 'chrome', ka: 'ქრომი', en: 'Chrome', sw: 'linear-gradient(135deg,#ffffff,#9da1a6 55%,#e9ebee)' },
  { v: 'black', ka: 'შავი მატოვი', en: 'Matte black', sw: SW('#3a3a3c', '#0c0c0d') },
  { v: 'gold', ka: 'ოქროს&shy;ფერი', en: 'Gold', sw: SW('#f3d9a4', '#a67c3f') },
  { v: 'silver', ka: 'ვერცხლის&shy;ფერი', en: 'Silver', sw: SW('#eceef0', '#9b9fa4') },
  { v: 'graphite', ka: 'გრაფიტი', en: 'Graphite', sw: SW('#7b7e83', '#36383c') },
  { v: 'nickel', ka: 'ბრაშირე&shy;ბული ნიკელი', en: 'Brushed nickel', sw: 'repeating-linear-gradient(90deg,#d6d0c4 0 2px,#b4ad9f 2px 4px)' },
  { v: 'copper', ka: 'სპილენძის&shy;ფერი', en: 'Copper', sw: SW('#e6a57a', '#8a4d2a') },
];
const pick = (list, keys) => keys.map(k => list.find(x => x.v === k));
const mmList = (vals) => vals.map(v => ({ v, ka: `${v} მმ`, en: `${v} mm` }));
const HARDWARE = 300;                         // shower hardware, flat
const MIN_MM = { shower: 6, partition: 8 };   // thinnest glass offered per product
const glassMm = (p) => Object.keys(GLASS_PRICE[S.glassType || 'tempered'][S.surface || 'smooth'].base).map(Number).filter(v => v >= MIN_MM[p]);
const LISTS = {
  thickness: {
    mirror: mmList([4, 5, 6]),
    railing: [['88', '8.8.2', '17.5'], ['1010', '10.10.2', '21.5'], ['1212', '12.12.2', '25.5']].map(([v, n, mm]) => ({ v, ka: n, en: n, dka: `<span>ლამინირებული · </span>${mm} მმ`, den: `<span>Laminated · </span>${mm} mm` })),
  },
  color: { shower: COLORS, partition: COLORS, railing: pick(COLORS, ['clear', 'satin', 'black', 'brown', 'white']) },
  finish: {
    shower: FINISHES,
    partition: [{ v: 'black', ka: 'შავი მატოვი', en: 'Matte black', sw: SW('#3a3a3c', '#0c0c0d') }, { v: 'white', ka: 'თეთრი', en: 'White', sw: SW('#ffffff', '#d6d4cf') }, { v: 'silver', ka: 'ალუმინი', en: 'Aluminium', sw: SW('#eceef0', '#9b9fa4') }, ...pick(FINISHES, ['graphite', 'gold'])],
    railing: [{ v: 'chrome', ka: 'უჟანგავი ფოლადი', en: 'Stainless steel', sw: 'linear-gradient(135deg,#ffffff,#9da1a6 55%,#e9ebee)' }, ...pick(FINISHES, ['black', 'gold', 'graphite', 'nickel'])],
  },
};
const DOORS = [
  { v: 'none', ka: 'კარის გარეშე', en: 'No door', dka: 'მხოლოდ ფიქსირებული მინა.', den: 'Fixed glass only.' },
  { v: 'swing', ka: 'ანჯამიანი კარი', en: 'Swing door', dka: 'იღება ერთ მხარეს, ანჯამებით კედელზე.', den: 'Opens one way on wall hinges.' },
  { v: 'sliding', ka: 'გასაწევი კარი', en: 'Sliding door', dka: 'მოძრაობს ზედა რელსზე — ზოგავს სივრცეს.', den: 'Runs on a top rail — saves space.' },
  { v: 'double', ka: 'ორფრთიანი კარი', en: 'Double door', dka: 'ფართო, საზეიმო შესასვლელი.', den: 'A wide, grand entrance.' },
];
const TONES = [
  { v: 'silver', ka: 'ვერცხლის&shy;ფერი', en: 'Silver', sw: SW('#f4f6f7', '#9aa2a8') },
  { v: 'graphite', ka: 'გრაფიტი', en: 'Graphite', sw: SW('#7d8389', '#2f3337') },
  { v: 'bronze', ka: 'ბრინჯაოს&shy;ფერი', en: 'Bronze', sw: SW('#d6b08a', '#6a4a30') },
  { v: 'antique', ka: 'ანტიკური', en: 'Antique', sw: 'radial-gradient(circle at 30% 30%,#e0d6c4,#7d7466)' },
];
const LEDTEMPS = [
  { v: 'warm', ka: 'თბილი · 3000K', en: 'Warm · 3000K', sw: SW('#ffe2b8', '#ffad5c') },
  { v: 'neutral', ka: 'ნეიტრალური · 4000K', en: 'Neutral · 4000K', sw: SW('#fffaf0', '#f2e2c4') },
  { v: 'cool', ka: 'ცივი · 6000K', en: 'Cool · 6000K', sw: SW('#f4f9ff', '#b8d4ff') },
];
const FRAMES = [
  { v: 'none', ka: 'ჩარჩოს გარეშე', en: 'Frameless', sw: 'repeating-linear-gradient(45deg,transparent 0 4px,rgba(255,255,255,.35) 4px 5px)' },
  ...pick(FINISHES, ['black', 'gold']),
  { v: 'chrome', ka: 'ქრომი', en: 'Chrome', sw: 'linear-gradient(135deg,#ffffff,#9da1a6 55%,#e9ebee)' },
  ...pick(FINISHES, ['graphite', 'copper']),
];
const PLACEMENTS = [
  { v: 'stair', ka: 'კიბე', en: 'Staircase', dka: 'მოაჯირი მიჰყვება კიბის დახრილობას.', den: 'The railing follows the slope of the stairs.' },
  { v: 'balcony', ka: 'აივანი / ტერასა', en: 'Balcony / terrace', dka: 'სწორი ხაზი იატაკის კიდეზე.', den: 'A straight run along the floor edge.' },
];
const RAILS = [
  { v: 'none', ka: 'სახელურის გარეშე', en: 'No handrail' },
  { v: 'cap', ka: 'ზედა პროფილი', en: 'Top cap' },
  { v: 'round', ka: 'მრგვალი სახელური', en: 'Round handrail' },
  { v: 'square', ka: 'ოთხკუთხა სახელური', en: 'Square handrail' },
];
const YESNO = [{ v: true, ka: 'დიახ', en: 'Yes' }, { v: false, ka: 'არა', en: 'No' }];

/* ---------------- questions ----------------
   short = name in the list of choices; look = part of the model the camera goes to and the label points at;
   flash = what lights up once an answer is chosen */
const Q = {
  glassType: { ka: 'შეარჩიე სასურველი მინის ტიპი', en: 'Choose the glass type', short: ['მინის ტიპი', 'Glass type'], list: () => GLASS_TYPES, kind: 'cards', look: 'glass', cam: 'all' },
  surface: { ka: 'მინის ზედაპირის რომელი ტიპი გსურთ?', en: 'Which type of glass surface would you like?', short: ['ზედაპირი', 'Surface'], list: () => SURFACES, kind: 'cards', look: 'glass', flash: 'glass' },
  color: { ka: 'შეარჩიე სასურველი მინის ფერი', en: 'Choose the glass colour', short: ['მინის ფერი', 'Glass colour'], list: () => LISTS.color[product], kind: 'swatch', look: 'glass', flash: 'glass' },
  thickness: { ka: 'შეარჩიე შუშის სისქე', en: 'Choose the glass thickness', short: ['სისქე', 'Thickness'], list: () => LISTS.thickness[product] || mmList(glassMm(product)), kind: product === 'railing' ? 'cards' : 'chips', look: 'edge', flash: 'edge' },
  hw: { ka: 'გსურთ ფურნიტურის დამატება?', en: 'Would you like to add hardware?', short: ['ფურნიტურა', 'Hardware'], list: () => YESNO, kind: 'chips', look: () => S.hw === false ? 'base' : 'hw', cam: 'glass', flash: 'all' },
  finish: { ...{ partition: { ka: 'შეარჩიე პროფილის ფერი', en: 'Choose the profile colour', short: ['პროფილის ფერი', 'Profile colour'] }, railing: { ka: 'შეარჩიე მეტალის ფერი', en: 'Choose the metal finish', short: ['მეტალის ფერი', 'Metal finish'] } }[product] || { ka: 'შეარჩიე ფურნიტურის ფერი', en: 'Choose the hardware finish', short: ['ფურნიტურის ფერი', 'Finish'] }, list: () => LISTS.finish[product], kind: 'swatch', look: 'hw', flash: 'all' },
  door: { ka: 'შეარჩიე კარის ტიპი', en: 'Choose the door', short: ['კარი', 'Door'], list: () => DOORS, kind: 'cards', look: 'door' },
  tone: { ka: 'შეარჩიე სარკის ტონი', en: 'Choose the mirror tone', short: ['ტონი', 'Tone'], list: () => TONES, kind: 'swatch', look: 'glass' },
  led: { ka: 'გსურთ LED განათება?', en: 'Would you like LED backlighting?', short: ['LED განათება', 'LED'], list: () => YESNO, kind: 'chips', look: 'led' },
  ledTemp: { ka: 'შეარჩიე განათების ტონი', en: 'Choose the light colour', short: ['განათების ტონი', 'Light colour'], list: () => LEDTEMPS, kind: 'swatch', look: 'led' },
  frame: { ka: 'შეარჩიე ჩარჩო', en: 'Choose the frame', short: ['ჩარჩო', 'Frame'], list: () => FRAMES, kind: 'swatch', look: 'frame', flash: 'all' },
  antifog: { ka: 'გსურთ ანტი-ორთქლის ფუნქცია?', en: 'Add anti-fog heating?', short: ['ანტი-ორთქლი', 'Anti-fog'], list: () => YESNO, kind: 'chips', look: 'fog' },
  placement: { ka: 'სად დამონტაჟდება მოაჯირი?', en: 'Where will the railing go?', short: ['განთავსება', 'Placement'], list: () => PLACEMENTS, kind: 'cards', look: 'all' },
  rail: { ka: 'გსურთ სახელურის დამატება?', en: 'Add a handrail?', short: ['სახელური', 'Handrail'], list: () => RAILS, kind: 'chips', look: 'rail', flash: 'rail' },
  size: { ...{ railing: { ka: 'შეარჩიე მოაჯირის ზომა', en: 'Choose the railing size' }, mirror: { ka: 'შეარჩიე სარკის ზომა', en: 'Choose the mirror size' } }[product] || { ka: 'შეარჩიე შუშის ზომა', en: 'Choose the glass size' }, short: ['ზომა', 'Size'], kind: 'size', look: 'size' },
};
const FLOWS = {
  shower: type === 'walkin' ? ['glassType', 'surface', 'color', 'thickness', 'hw', 'finish', 'size'] : ['glassType', 'surface', 'color', 'thickness', 'finish', 'size'],
  partition: ['glassType', 'surface', 'color', 'thickness', 'door', 'finish', 'size'],
  mirror: ['tone', 'thickness', 'led', 'ledTemp', 'frame', 'antifog', 'size'],
  railing: ['placement', 'thickness', 'color', 'rail', 'finish', 'size'],
};
const DIMS = { l: ['სიგრძე', 'Length'], h: ['სიმაღლე', 'Height'], w: product === 'railing' ? ['სიგრძე', 'Length'] : ['სიგანე', 'Width'] };

/* ---------------- pricing ---------------- */
/* glass + colour lines shared by shower and partition; billed = m² charged, area = m² shown */
function glassLines(s, area, billed = area) {
  const g = GLASS_PRICE[s.glassType][s.surface], L = [];
  const name = `${nm('glassType', s.glassType)}, ${nm('surface', s.surface)}`;
  L.push([T(`მინა: ${name}, ${s.thickness} მმ · ${area.toFixed(2)} მ²`, `Glass: ${name}, ${s.thickness} mm · ${area.toFixed(2)} m²`), billed * g.base[s.thickness]]);
  if (s.color !== 'clear') L.push([T(`ფერი: ${nm('color', s.color)}`, `Colour: ${nm('color', s.color)}`), billed * g.color[s.thickness]]);
  return L;
}
const PRICE = {
  shower(s, w, h, D) {
    const INS = { hinged: 220, walkin: 200, sliding: 240, pivot: 240, ushape: 280, niche: 220, pentagon: 280, bathscreen: 150 };
    const area = { hinged: (w + D) * h, walkin: w * h, sliding: w * 1.1 * h + (D - 0.05) * h, pivot: (w + D) * h, ushape: (w + 2 * D) * h, niche: w * h, pentagon: (0.84 * w + Math.hypot(0.58 * w, 0.58 * w)) * h, bathscreen: w * h }[s.type];
    const L = glassLines(s, area, Math.max(area, 0.8));
    if (s.hw) L.push([T(`ფურნიტურა: ${nm('finish', s.finish)}`, `Hardware: ${nm('finish', s.finish)}`), HARDWARE]);
    else if (s.type === 'walkin') L.push([T('ალუმინის იატაკის პროფილი', 'Aluminium floor profile'), 90]);
    L.push([T('მიტანა და მონტაჟი', 'Delivery & installation'), INS[s.type]]);
    return L;
  },
  partition(s, w, h) {
    const SYS = { frameless: 110, slim: 170, loft: 170 }, FIN = { black: 1.1, white: 1.1, silver: 1, graphite: 1.15, gold: 1.3 };
    const DOOR = { none: 0, swing: 950, sliding: 1350, double: 1700 };
    const area = w * h, L = glassLines(s, area);
    L.push([T(`სისტემა: ${tn(s)} · ${nm('finish', s.finish)}`, `System: ${tn(s)} · ${nm('finish', s.finish)}`), (w * SYS[s.type] + (s.type === 'loft' ? area * 150 : 0)) * FIN[s.finish]]);
    if (DOOR[s.door]) L.push([T(`კარი: ${nm('door', s.door)}`, `Door: ${nm('door', s.door)}`), DOOR[s.door] * FIN[s.finish]]);
    L.push([T('მიტანა და მონტაჟი', 'Delivery & installation'), Math.max(250, area * 45)]);
    return L;
  },
  mirror(s, w, h) {
    const area = s.type === 'oval' ? Math.PI * w * h / 4 : w * h, per = s.type === 'oval' ? Math.PI * (w + h) / 2 : 2 * (w + h);
    const A = Math.max(area, 0.25), TH = { 4: 95, 5: 120, 6: 150 }, TONE = { silver: 0, graphite: 55, bronze: 55, antique: 120 };
    const CUT = { rect: 0, rounded: 45, oval: 80, arch: 110 }, FR = { black: 75, gold: 110, chrome: 90, graphite: 85, copper: 100 };
    const L = [];
    L.push([T(`სარკე ${s.thickness} მმ, ${nm('tone', s.tone)} · ${area.toFixed(2)} მ²`, `Mirror ${s.thickness} mm, ${nm('tone', s.tone)} · ${area.toFixed(2)} m²`), A * (TH[s.thickness] + TONE[s.tone])]);
    L.push([T(`ფორმა და კიდის დამუშავება · ${tn(s)}`, `Shape & edge polishing · ${tn(s)}`), per * 14 + CUT[s.type]]);
    if (s.led) L.push([T(`LED განათება · ${nm('ledTemp', s.ledTemp)}`, `LED backlight · ${nm('ledTemp', s.ledTemp)}`), per * 60 + 85]);
    if (s.frame && s.frame !== 'none') L.push([T(`ჩარჩო: ${nm('frame', s.frame)}`, `Frame: ${nm('frame', s.frame)}`), per * FR[s.frame]]);
    if (s.antifog) L.push([T('ანტი-ორთქლი', 'Anti-fog heater'), 130]);
    L.push([T('მიტანა და მონტაჟი', 'Delivery & installation'), 60]);
    return L;
  },
  railing(s, w, h) {
    const area = w * h, G = { '88': 480, '1010': 640, '1212': 790 }, MOUNT = { standoff: 170, channel: 260, spigot: 140 };
    const TINT = { clear: 0, black: 90, brown: 90, satin: 60, white: 70 };   // per m²
    const RAIL = { none: 0, cap: 110, round: 150, square: 165 }, FIN = { chrome: 1, black: 1.12, gold: 1.35, graphite: 1.2, nickel: 1.25 };
    const k = s.placement === 'stair' ? 1.1 : 1, L = [];
    L.push([T(`მინა ${nm('thickness', s.thickness)} · ${area.toFixed(2)} მ²`, `Glass ${nm('thickness', s.thickness)} · ${area.toFixed(2)} m²`), Math.max(area, 0.8) * (G[s.thickness] + TINT[s.color]) * k]);
    L.push([T(`სამაგრი: ${tn(s)} · ${w.toFixed(1)} მ`, `Mounting: ${tn(s)} · ${w.toFixed(1)} m`), w * MOUNT[s.type] * FIN[s.finish]]);
    if (RAIL[s.rail]) L.push([T(`სახელური: ${nm('rail', s.rail)}`, `Handrail: ${nm('rail', s.rail)}`), w * RAIL[s.rail] * FIN[s.finish] * k]);
    L.push([T('მიტანა და მონტაჟი', 'Delivery & installation'), Math.max(180, w * 65)]);
    return L;
  },
};

/* ---------------- answers ---------------- */
const S = {};                                  // one entry per question, sizes in cm; "sized" = the size step was confirmed
const range = () => sizeRange(product, type, S.placement);
const startSize = () => Object.entries(range()).forEach(([k, r]) => { S[k] = r[2]; });
function clear() { Object.keys(S).forEach(k => { delete S[k]; }); Object.assign(S, { product, type }); if (product === 'shower' && type !== 'walkin') S.hw = true; startSize(); }
clear();
const tight = matchMedia('(max-width: 980px)'); tight.addEventListener('change', () => { if (cur === 'surface') look(); });    // in a small picture the flutes of the glass only show from close by
const partOf = (k) => { const p = k === 'surface' && tight.matches ? 'edge' : Q[k]?.look; return typeof p === 'function' ? p() : p || 'size'; };      // the part of the model a question is about
const flow = () => FLOWS[product].filter(k => !(k === 'finish' && S.hw === false) && !(k === 'ledTemp' && S.led === false));
const has = (k) => k === 'size' ? !!S.sized : S[k] !== undefined && S[k] !== null;
const listOf = (k) => Q[k].list ? Q[k].list() : [];
const optOf = (k, v) => listOf(k).find(x => x.v === v);
const nm = (k, v) => { const c = optOf(k, v); return c ? T(c.ka, c.en) : ''; };
const tn = () => T(...TYPE_NAMES[product][type]);
const sizeText = () => `<span>${Object.keys(range()).map(k => `${range().l ? T(...DIMS[k]) + ' ' : ''}${S[k]}`).join(' × ')} ${CM}</span>`;

/* answers → what the 3D model shows; step = open question */
function map3d(s, step) {
  const o = { w: s.w / 100, h: s.h / 100 }, sheet = { look: s.color || 'clear', flute: s.surface === 'fluted' ? 1 : 0, lam: s.glassType === 'laminated' }, on = s.glassType ? 1 : 0;
  if (s.l) o.l = s.l / 100;
  if (product === 'shower') return { ...o, ...sheet, glassP: on, t: (s.thickness || 8) / 1000, hwP: s.hw ? on : 0, finish: s.finish || 'chrome' };
  if (product === 'partition') return { ...o, ...sheet, glassP: on, t: (s.thickness || 10) / 1000, hwP: on, finish: s.finish || 'black', door: s.door || 'none' };
  if (product === 'mirror') {
    const framed = s.frame && s.frame !== 'none';
    return { ...o, glassP: s.tone ? 1 : 0, tone: s.tone || 'silver', t: (s.thickness || 5) / 1000, ledP: s.led ? 1 : 0, temp: s.ledTemp || 'warm', frame: s.frame || 'none', hwP: framed ? 1 : 0, finish: framed ? s.frame : 'black', steamP: step === 'antifog' ? 1 : 0, clearP: s.antifog ? 1 : 0 };
  }
  const glass = s.thickness ? 1 : 0;
  return { ...o, placement: s.placement || 'stair', side: s.side || 'out', glassP: glass, t: RAIL_T[s.thickness || '1010'], look: s.color || 'clear', hwP: glass, rail: s.rail || 'none', finish: s.finish || 'chrome' };
}

/* ---------------- the list of steps ---------------- */
const list = $('#sbSteps'), next = $('#sbNext'), prev = $('#sbPrev'), row = (k) => $(`.st[data-k="${k}"]`, list);
let cur = flow()[0];                           // the open step: a question or 'price'
let hot = null;                                // answer under the pointer, shown in 3D before it is chosen

const swatch = (c) => c.sw ? `<i class="sw" style="background:${c.sw}"></i>` : '';
function cards(key) {
  const opts = listOf(key);
  return `<div class="sb-choices k-${Q[key].kind} n-${opts.length}">${opts.map((c, i) => { const pic = c.sw ? '' : art(key, c.v, product); return `<button type="button" class="sb-c" data-v="${c.v}" aria-pressed="false" style="--i:${i}">${swatch(c)}${pic && `<span class="art">${pic}</span>`}<strong>${T(c.ka, c.en)}</strong>${c.dka ? `<small>${T(c.dka, c.den)}</small>` : ''}</button>`; }).join('')}</div>`;
}
const sliders = () => Object.entries(range()).map(([k, [mn, mx]]) => `<div class="dim" data-k="${k}">
    <div class="dim-head"><label for="r-${k}">${T(...DIMS[k])}</label><span>${mn}–${mx} ${CM}</span></div>
    <div class="dim-row"><input id="r-${k}" type="range" min="${mn}" max="${mx}" step="1" value="${S[k]}">
      <div class="numbox"><input type="number" min="${mn}" max="${mx}" value="${S[k]}" inputmode="numeric" aria-label="${DIMS[k].join(' / ')}"><span>${CM}</span></div></div></div>`).join('')
  + `<p class="hint">${T('ზომა იცვლება 3D-ში რეალურ დროში.', 'The size updates live in 3D.')}</p>`;
const fill = (key) => { $('.st-in', row(key)).innerHTML = Q[key].kind === 'size' ? sliders() : cards(key); if (key === 'size') tracks(); };
const tracks = () => $$('input[type=range]', list).forEach(x => x.style.setProperty('--p', ((x.value - x.min) / (x.max - x.min) * 100).toFixed(1) + '%'));

list.innerHTML = [...FLOWS[product], 'price'].map(k => `<li class="st" data-k="${k}">
    <button type="button" class="st-row" aria-controls="st-${k}"><i class="st-n"></i><span class="st-t">${T(...(k === 'price' ? ['ფასი', 'Price'] : Q[k].short))}</span><span class="st-v"></span></button>
    <div class="st-body" id="st-${k}"><div>${k === 'price' ? '' : `<h2 class="h-m">${T(Q[k].ka, Q[k].en)}</h2><div class="st-in"></div>`}${k === 'glassType' ? `<button type="button" class="sb-break link" disabled>${T('ნახე, როგორ ტყდება', 'See how it breaks')}</button>` : ''}</div></div></li>`).join('');
FLOWS[product].forEach(fill);

function draw() {
  const f = flow(), left = f.findIndex(k => !has(k)), reach = left < 0 ? f.length : left;     // everything up to the first open question can be opened
  $$('.st', list).forEach(li => {
    const k = li.dataset.k, i = k === 'price' ? f.length : f.indexOf(k), open = k === cur, ok = k !== 'price' && has(k), c = ok && optOf(k, S[k]), r = $('.st-row', li);
    li.hidden = i < 0; li.classList.toggle('is-open', open); li.classList.toggle('is-done', ok);
    r.disabled = i > reach; r.setAttribute('aria-expanded', open); $('.st-body', li).inert = !open; $('.st-n', li).textContent = i + 1;
    $('.st-v', li).innerHTML = k === 'size' ? (ok || open ? sizeText() : '') : c ? `${swatch(c)}<span>${T(c.ka, c.en)}</span>` : '';
    $$('.sb-c', li).forEach(b => b.setAttribute('aria-pressed', ok && b.dataset.v === String(S[k])));
  });
  const n = f.filter(has).length, to = target();
  $('#sbCount').innerHTML = T(`არჩეულია ${n} / ${f.length}`, `${n} of ${f.length} chosen`);
  $('#sbSeg').innerHTML = f.map(k => `<i class="${has(k) ? 'on' : ''}${k === cur ? ' at' : ''}"></i>`).join('');
  next.hidden = false; next.disabled = cur !== 'size' && cur !== 'price' && !has(cur); prev.style.visibility = cur === f[0] ? 'hidden' : '';
  next.parentElement.classList.toggle('idle', cur === f[0] && next.disabled);           // nothing to go back or on to yet: phones use the room for the answers
  next.innerHTML = next.disabled ? T('აირჩიე ვარიანტი', 'Choose an option') : cur === 'price' ? T('შეკვეთა&nbsp;→', 'Order&nbsp;→') : to === 'price' ? T('ფასის გამოთვლა&nbsp;→', 'Calculate price&nbsp;→') : T(`შემდეგი: ${Q[to].short[0]}&nbsp;→`, `Next: ${Q[to].short[1]}&nbsp;→`);
  const brk = $('.sb-break', list); if (brk) brk.disabled = !S.glassType || !studio;
}
/* where "next" leads: the first question without an answer, then the price */
const target = () => flow().find(k => k !== cur && !has(k)) || 'price';

function go(key) {
  if (key === cur) return;
  clearTimeout(go.t); cur = key; hot = null; if (key === 'price') price();
  if (key === 'finish' && type === 'standoff') S.side = 'out';                         // point fixings sit on the outer face of the floor
  draw(); show(); look(); $('.st-row', row(key)).focus({ preventScroll: true });
  Promise.allSettled(list.getAnimations({ subtree: true }).filter(a => a.transitionProperty === 'grid-template-rows').map(a => a.finished)).then(() => { if (cur === key) reveal(row(key)); });
}
/* scroll so that all answers of the open step lie between the stage (phone) or header (desktop) and the buttons below */
const phone = () => matchMedia('(max-width: 539px), (max-width: 980px) and (min-height: 501px)').matches;      // stage above the questions, same condition as in builder.css
function reveal(li) {
  const small = phone(), panel = list.parentElement, r = li.getBoundingClientRect(), up = r.top - (parseFloat(getComputedStyle(stage).top) || 0) - (small ? stage.offsetHeight : 4), down = r.bottom - innerHeight + next.parentElement.offsetHeight;
  panel.style.minHeight = small ? px(r.top - panel.getBoundingClientRect().top + innerHeight - stage.offsetHeight) : '';
  const by = Math.min(small || up < 0 ? up : down > 0 ? Math.min(down, up) : 0, panel.getBoundingClientRect().bottom - innerHeight);      // never past the end of the list: the stage would leave the screen
  if (Math.abs(by) > 1) scrollBy({ top: by, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
function choose(key, v) {
  const fresh = !has(key), same = S[key] === v, bare = !next.offsetParent; S[key] = v; hot = null;
  if (key === 'glassType' || key === 'surface') { if (!glassMm(product).includes(S.thickness)) S.thickness = null; fill('thickness'); }     // the price list decides which thicknesses exist
  if (key === 'hw' && !v) S.finish = null;
  if (key === 'led' && !v) S.ledTemp = null;
  if (key === 'placement' && !same) { startSize(); S.sized = false; S.side = 'out'; fill('size'); }
  draw(); show(); clearTimeout(go.t); if (bare) reveal(row(key));                    // small screens: the bar with the buttons has just appeared below the answers
  if (!studio) return;
  if (Q[key].flash) studio.flash(Q[key].flash);
  if (key === 'door' ? v !== 'none' : key === 'glassType' && fresh) go.t = setTimeout(() => studio.peek(), key === 'door' ? 700 : 1500);      // the door opens and closes once, so it is clear that it can be used
}

const valueOf = (key, raw) => raw === 'true' ? true : raw === 'false' ? false : key === 'thickness' && product !== 'railing' ? +raw : raw;
const hit = (e) => { const b = e.target.closest?.('.sb-c'); return b && list.contains(b) ? [b.closest('.st').dataset.k, b] : []; };
list.addEventListener('click', (e) => {
  const [key, b] = hit(e); if (b) return choose(key, valueOf(key, b.dataset.v));
  const r = e.target.closest('.st-row'); if (r) return go(r.parentElement.dataset.k);
  if (e.target.closest('.sb-break')) studio?.demoGlass(S.glassType);
});
list.addEventListener('pointerover', (e) => { const [key, b] = hit(e); if (!b || e.pointerType !== 'mouse' || key === 'placement') return; hot = { [key]: valueOf(key, b.dataset.v) }; show(); });
list.addEventListener('pointerout', (e) => { if (hot && !e.relatedTarget?.closest?.('.sb-c')) { hot = null; show(); } });
next.addEventListener('click', () => {
  if (cur === 'price') { $('.sb-order', list).scrollIntoView({ block: phone() ? 'start' : 'nearest' }); return $('#so-n').focus({ preventScroll: true }); }
  if (cur === 'size') S.sized = true; go(target());
});
prev.addEventListener('click', () => { const f = flow(); go(cur === 'price' ? f[f.length - 1] : f[f.indexOf(cur) - 1]); });

/* sizes: slider and number box follow each other, the matching dimension line lights up */
let dimOn = '';
function setSize(k, v, from) {
  const [mn, mx] = range()[k], box = $(`.dim[data-k="${k}"]`, list); if (v !== '' && !isNaN(v)) S[k] = Math.round(Math.max(mn, Math.min(mx, +v)));       // an emptied field keeps the last size
  $$('input', box).forEach(x => { if (x !== from) x.value = S[k]; }); tracks(); $('.st-v', row('size')).innerHTML = sizeText(); show();
}
const dimOf = (e) => e.target.closest?.('.dim')?.dataset.k || '';
list.addEventListener('input', (e) => { if (e.target.type === 'range') setSize(dimOf(e), e.target.value, e.target); else if (e.target.form) who[e.target.name] = e.target.value; });
list.addEventListener('change', (e) => { if (e.target.type === 'number') setSize(dimOf(e), e.target.value); });
['pointerover', 'focusin'].forEach(t => list.addEventListener(t, (e) => { const k = dimOf(e); if (k !== dimOn) { dimOn = k; $$('[data-dim]', stage).forEach(x => x.classList.toggle('on', x.dataset.dim === k)); } }));

/* ---------------- price ---------------- */
const who = {};                                // name and phone as typed so far: the form is written anew on every visit
function price() {
  const lines = PRICE[product](S, S.w / 100, S.h / 100, S.l / 100), total = Math.round(+lines.reduce((a, l) => a + l[1], 0).toFixed(2) / 10) * 10, names = PRODUCT_NAMES[product];
  $('#st-price > div').innerHTML = `
    <span class="eyebrow">${T(`შენი ${names[0].toLowerCase()}`, `Your ${names[1].toLowerCase()}`)}</span>
    <h2 class="h-m">${T('სავარაუდო ღირებულება', 'Estimated price')}</h2>
    <div class="sb-total" aria-label="${money(total)}"><b></b><i class="caret"></i></div>
    <p class="sb-note">${T('მითითებული ფასი საორიენტაციოა, და შესაძლოა შეიცვალოს. ზუსტი ღირებულების დასადგენად, გთხოვთ, <a href="contact.html">დაგვიკავშირდეთ</a>.', 'The price shown is an estimate and may change. For an exact price, please <a href="contact.html">contact us</a>.')}</p>
    <ul class="lines">${lines.map(([l, v]) => `<li><span>${l}</span><b>${money(v)}</b></li>`).join('')}</ul>
    <p class="muted small">${T('ფასები მოიცავს დღგ-ს.', 'Prices include VAT.')}</p>
    <form class="sb-order" novalidate>
      <div class="fld"><label for="so-n">${T('სახელი', 'Name')}</label><input id="so-n" name="name" required autocomplete="name"></div>
      <div class="fld"><label for="so-p">${T('ტელეფონი', 'Phone')}</label><input id="so-p" name="phone" type="tel" required autocomplete="tel"></div>
      <button class="btn btn-solid" type="submit">${T('შეკვეთა', 'Order')}</button>
    </form>
    <div class="sb-again"><button type="button" class="link" id="sbRestart">${T('თავიდან დაწყება', 'Start over')}</button><a class="link" href="products.html#${product}">${T('სხვა ტიპი', 'Another type')}</a></div>`;
  $$('.sb-order input', list).forEach(x => { x.value = who[x.name] || ''; });
  const txt = money(total), el = $('.sb-total b', list); let i = 0;
  clearInterval(price.t); price.t = setInterval(() => { el.textContent = txt.slice(0, ++i); if (i >= txt.length) clearInterval(price.t); }, 85);
  $('#sbRestart').addEventListener('click', () => { studio?.setDoor(0); clear(); FLOWS[product].forEach(fill); go(flow()[0]); });
  // the button at the bottom leads to the form; it steps aside while the form itself is on the screen
  price.see?.disconnect(); price.see = new IntersectionObserver(([e]) => { if (cur === 'price') next.hidden = e.intersectionRatio > 0.9; }, { rootMargin: '0px 0px -70px', threshold: 0.9 }); price.see.observe($('.sb-order button', list));
  $('.sb-order', list).addEventListener('submit', (e) => {
    e.preventDefault(); const f = e.target; if (!f.reportValidity()) return;
    // NOTE: no backend yet — connect this payload to email / CRM.
    console.info('Glass Studio order', { ...S, total, customer: Object.fromEntries(new FormData(f)) });
    price.see.disconnect(); next.hidden = true; f.outerHTML = `<p class="sb-ok">${T('მადლობა! მენეჯერი დაგიკავშირდებათ 1 სამუშაო საათში.', 'Thank you! A manager will call you within one business hour.')}</p>`;
  });
}

/* ---------------- 3D stage ---------------- */
const stage = $('#sbStage'), over = $('#sbOver'), canvas = $('#sbCanvas'), doorBtn = $('#sbDoor'), sideBtns = $('#sbSide'), reset = $('#sbReset');
let studio = null, grips = [];

const show = () => { studio?.set(map3d({ ...S, ...hot }, cur)); tools(); label(); };
const look = () => { if (!studio) return; studio.focus(cur === 'price' ? 'all' : Q[cur].cam || partOf(cur)); studio.hint(cur === 'door'); };

/* the label with a leader line: names what the open question is about, on the model itself */
const call = $('#sbCall');
function label() {
  const k = cur, v = hot && k in hot ? hot[k] : S[k], c = Q[k]?.list && v !== undefined && v !== null && optOf(k, v);
  call.lastElementChild.innerHTML = c ? `<small>${T(...Q[k].short)}</small>${T(c.ka, c.en)}` : ''; call.w = 0; if (studio) place();                    // a new text at its new place at once
}
function tools() {
  const door = studio?.hasDoor() && S.glassType, open = door && studio.isOpen(); doorBtn.hidden = $('#sbHint .door').hidden = !door; doorBtn.setAttribute('aria-pressed', !!open);
  doorBtn.lastElementChild.innerHTML = open ? T('დახურე კარი', 'Close the door') : T('გააღე კარი', 'Open the door');
  sideBtns.hidden = !studio || S.placement !== 'balcony'; $$('button', sideBtns).forEach(b => b.setAttribute('aria-pressed', b.dataset.side === (S.side || 'out')));
}
/* a round button next to every door handle: pull it, or just click it */
function grip(i) {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'sb-grip'; b.innerHTML = '<b><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg></b>'; over.append(b);
  let g = null; const at = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  b.addEventListener('pointerdown', (e) => { delete b.dataset.drag; if (e.button || !e.isPrimary) return; const [x, y] = at(e), q = studio.anchors('door').grips[i]; g = { id: e.pointerId, x, y, dx: q.x - x, dy: q.y - y }; b.setPointerCapture(e.pointerId); });
  b.addEventListener('pointermove', (e) => {
    if (!g) return; const [x, y] = at(e); if (!g.moved && Math.hypot(x - g.x, y - g.y) < 5) return;
    if (!g.moved) { g.moved = true; studio.grabDoor(i, x + g.dx, y + g.dy); } else studio.moveDoor(x + g.dx, y + g.dy);
  });
  const up = () => { if (g?.moved) { studio.dropDoor(); b.dataset.drag = '1'; place(); } g = null; };
  addEventListener('pointerdown', (e) => { if (!g || e.pointerId === g.id) return; if (g.moved) studio.undoDoor(); g = null; b.dataset.drag = '1'; }, true);       // two fingers never mean the door
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
  b.addEventListener('click', () => { if (b.dataset.drag) { delete b.dataset.drag; return; } studio.toggleDoor(i); });
  return b;
}
const px = (n) => n.toFixed(1) + 'px', title = $('.sb-top strong');
let edge = [0, 0];                             // right and lower end of the title in the picture: no label goes over it
/* labels, dimension lines and handle buttons follow the model; runs after every drawn picture */
function place() {
  const a = studio.anchors(partOf(cur)), up = studio.disp.glassP > 0.9 && !studio._cut, W = canvas.clientWidth, H = canvas.clientHeight, low = H - (studio.user || W < 700 && !(doorBtn.hidden && sideBtns.hidden) ? 78 : 20);
  if (reset.hidden === !!studio.user) reset.hidden = !studio.user;
  const sized = (cur === 'size' || cur === 'price') && !studio._cut; stage.classList.toggle('dims-on', sized);
  const mid = !sized ? [] : a.dims.map(({ k, a: p, b: q }) => { const m = k === 'h' ? 0.72 : 0.5, x = Math.max(38, Math.min(W - 38, p.x + (q.x - p.x) * m)); return [x, Math.max(x - 36 < edge[0] ? edge[1] + 20 : 0, Math.min(low, p.y + (q.y - p.y) * m))]; });
  mid.forEach((u, i) => mid.slice(0, i).forEach((v) => {                                                 // two size labels that would touch move apart
    const d = Math.max(0, 66 - Math.abs(u[0] - v[0])) * Math.max(0, Math.min(1, (38 - Math.abs(u[1] - v[1])) / 6)) * (u[0] < v[0] ? -0.5 : 0.5), a = Math.min(u[0], v[0]) - Math.abs(d), b = Math.max(u[0], v[0]) + Math.abs(d), e = d && Math.max(0, 38 - a) - Math.max(0, b - W + 38);
    u[0] += d + e; v[0] += e - d;
  }));
  if (sized) a.dims.forEach(({ k, a: p, b: q, cm }, i) => {
    const l = $(`path[data-dim="${k}"]`, stage), t = $(`span[data-dim="${k}"]`, stage), n = Math.hypot(q.x - p.x, q.y - p.y) || 1, ux = (q.y - p.y) / n * 7, uy = (p.x - q.x) / n * 7;     // short cross strokes at both ends
    l.setAttribute('d', `M${p.x - ux} ${p.y - uy}L${p.x + ux} ${p.y + uy}M${p.x} ${p.y}L${q.x} ${q.y}M${q.x - ux} ${q.y - uy}L${q.x + ux} ${q.y + uy}`);
    t.firstElementChild.textContent = cm; t.style.transform = `translate(${mid[i].map(px)}) translate(-50%, -50%)`;
  });
  const handles = up && partOf(cur) !== 'edge' && !['finish', 'hw', 'size', W < 600 && 'price'].includes(cur) ? a.grips : [];       // close-ups show the fittings themselves, small pictures the sizes
  const held = studio.grab?.i;                                                                          // the door being pulled: its button stays under the finger
  while (grips.length < handles.length) grips.push(grip(grips.length));
  grips.forEach((b, i) => {
    const g = handles[i]; b.hidden = !g?.vis; if (b.hidden) return;
    b.setAttribute('aria-label', g.open ? 'დახურე კარი / Close the door' : 'გააღე კარი / Open the door');
    if (b.turn === undefined || held !== i && Math.abs(Math.atan2(Math.sin(g.angle - b.turn), Math.cos(g.angle - b.turn))) > 0.2) { b.turn = g.angle; b.style.setProperty('--x', px(Math.cos(g.angle) * 38)); b.style.setProperty('--y', px(Math.sin(g.angle) * 38)); b.style.setProperty('--r', g.angle.toFixed(2) + 'rad'); }
  });
  // the button sits beside its handle, but never under the title or the row of buttons below, and the two of a double door never cover each other
  const [p, q] = handles, at = handles.map((g, i) => [g.x + Math.cos(grips[i].turn) * 38, g.y + Math.sin(grips[i].turn) * 38]), s = q && q.x < p.x ? -1 : 1;
  const push = p?.vis && q?.vis ? s * Math.max(0, Math.sqrt(Math.max(0, 54 ** 2 - (at[1][1] - at[0][1]) ** 2)) - s * (at[1][0] - at[0][0])) : 0;
  handles.forEach((g, i) => {
    if (!g.vis) return; const [x, y] = at[i], X = Math.max(32, Math.min(W - 32, x + (i ? push : -push) * (held === undefined ? 0.5 : held === i ? 0 : 1))), Y = Math.max(92, Math.min(H - 92, y));
    at[i] = [X, Y]; grips[i].style.transform = `translate(${px(g.x - x + X)}, ${px(g.y - y + Y)})`;
  });
  // the name of the choice stands beside its point: up and to the right, unless it would leave the picture or cover a round button there; it slides along below the title and above the buttons
  const named = up && a.spot.vis && !!call.lastElementChild.innerHTML; call.classList.toggle('on', named); if (!named) return;
  if (tight.matches) stage.classList.add('used');                                                       // a small picture has no room for the hint as well
  const { x, y } = a.spot, w = call.w ||= call.lastElementChild.offsetWidth, flip = x > W * 0.62, down = y < 130, gap = call.moved ? 40 : 28;
  const rate = ([flip, low]) => {
    const s = Math.min(44, (flip ? x : W - x) - w - 8), l = flip ? x - s - w : x + s, by = low ? y + 34 : y - 86, t = Math.max(l < edge[0] + 8 ? edge[1] + 6 : 44, Math.min(H - 122, by));
    return { flip, low, s, d: low ? t - y : y - 52 - t, bad: Math.abs(t - by) / 30 + (s < 0 ? 1 : 0) + handles.filter((g, i) => g.vis && at[i][0] > l - gap && at[i][0] < l + w + gap && at[i][1] > t - gap && at[i][1] < t + 52 + gap).length * 2 };
  };
  let to = rate([flip, down]); call.moved = to.bad > (call.moved ? 0.6 : 1);
  if (call.moved) to = [[!flip, down], [flip, !down], [!flip, !down]].map(rate).reduce((m, o) => o.bad < m.bad ? o : m, to);
  const ex = (to.flip ? -1 : 1) * Math.max(0, to.s), ey = to.low ? Math.max(to.d + 8, Math.min(to.d + 44, 40)) : -Math.max(to.d + 8, Math.min(to.d + 44, 40));      // where the line from the point meets it
  Object.entries({ '--s': px(to.s), '--d': px(to.d), '--n': px(Math.hypot(ex, ey)), '--r': Math.atan2(ey, ex).toFixed(3) + 'rad' }).forEach(v => call.style.setProperty(...v));
  call.style.transform = `translate(${px(x)}, ${px(y)})`; call.classList.toggle('flip', to.flip); call.classList.toggle('low', to.low);
}

doorBtn.addEventListener('click', () => studio.toggleDoor());
sideBtns.addEventListener('click', (e) => { const s = e.target.closest('button')?.dataset.side; if (s && s !== (S.side || 'out')) { S.side = s; show(); } });
reset.addEventListener('click', look);

async function start3d() {
  // all files at once: otherwise the browser finds them one import after the other
  const add = (href) => { const l = document.createElement('link'); l.rel = 'modulepreload'; l.href = href; if (/^http/.test(href)) l.crossOrigin = ''; document.head.append(l); };
  const three = import.meta.resolve?.('three'); if (three) add(three); [...PARTS.all, ...PARTS[product]].forEach(f => add(`js/${f}.js`));
  try {
    const [{ Studio }, { default: P }] = await Promise.all([import('./studio3d.js'), import(`./product-${product}.js`)]), s = new Studio(canvas, P);
    await s.open(type, map3d(S, cur)); studio = window.GS.studio = s;
    s.onFrame = place; s.onDoor = tools; s.onOrbit = () => stage.classList.add('used'); s.onBusy = (on) => stage.classList.toggle('busy', on);
    draw(); show(); look(); s.start(); new ResizeObserver(() => s.resize()).observe(canvas); stage.classList.add('live');
    new ResizeObserver(() => { const r = title.getBoundingClientRect(), f = stage.getBoundingClientRect(); edge = [r.right - f.left, r.bottom - f.top]; place(); }).observe(title);
    if (s.hasDoor() && S.glassType) go.t = setTimeout(() => s.peek(), 1200);
    if (product === 'railing' && !navigator.connection?.saveData) setTimeout(() => s.prepare({ placement: S.placement === 'balcony' ? 'stair' : 'balcony' }).catch(() => {}), 1500);        // the other place opens at once when it is chosen
  } catch (e) {
    console.warn('3D unavailable', e); stage.classList.add('no3d');
    $('#sbLoading span').innerHTML = T('3D ამ მოწყობილობაზე მიუწვდომელია — კითხვებს მაინც შეგიძლია უპასუხო.', '3D is not available on this device — you can still answer the questions.');
  }
}

$('#sbType').innerHTML = tn(); $('#sbProduct').innerHTML = T(...PRODUCT_NAMES[product]); $('#sbBackLink').href = `products.html#${product}`;
$('#sbLines').innerHTML = Object.keys(range()).map(k => `<path data-dim="${k}"/>`).join('');
over.insertAdjacentHTML('beforeend', Object.keys(range()).map(k => `<span class="sb-dim" data-dim="${k}"><b></b> ${CM}</span>`).join(''));
$('#sbHint').innerHTML = `${T('გადაათრიე — მოატრიალე', 'Drag to rotate')}<span class="wide"> · ${T('ბორბალი — მიახლოება', 'scroll to zoom')}</span><span class="door" hidden> · ${T('დააჭირე კარს — გაიღება', 'tap the door to open it')}</span>`;
document.title = `${TYPE_NAMES[product][type][0]} · ${PRODUCT_NAMES[product][0]} · 3D — Glass Studio`;
document.addEventListener('gs:lang', label);
draw(); label();
requestAnimationFrame(() => setTimeout(start3d));      // after the questions are painted
