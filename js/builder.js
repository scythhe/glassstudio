/* GLASS STUDIO — 3D builder for every product: question flow, live 3D updates and price.
   PRICES BELOW ARE PLACEHOLDERS (GEL, VAT incl.) — replace with the real price list. */
import { Studio, TYPES, sizeRange, RAIL_T } from './studio3d.js';

const T = (ka, en) => window.GS.T(ka, en);
const $ = (s) => document.querySelector(s);
const money = (n) => '₾ ' + Math.round(n).toLocaleString('en-US').replace(/,/g, ' ');

/* ---------------- names ---------------- */
const PRODUCT_NAMES = { shower: ['მინის საშხაპე', 'Glass shower'], partition: ['ტიხარი', 'Partition'], mirror: ['სარკე', 'Mirror'], railing: ['მოაჯირი', 'Railing'] };
const TYPE_NAMES = {
  shower: { hinged: ['ანჯამიანი', 'Hinged'], walkin: ['Walk-in პანელი', 'Walk-in panel'], sliding: ['გასაწევი', 'Sliding'], pivot: ['პივოტური', 'Pivot'], ushape: ['U-ფორმის', 'U-shaped'], niche: ['ნიშაში განთავსებული', 'In-niche'], pentagon: ['ხუთკუთხა', 'Pentagonal'], bathscreen: ['აბაზანის ტიხარი', 'Bath screen'] },
  partition: { frameless: ['უჩარჩო', 'Frameless'], slim: ['თხელი პროფილი', 'Slim profile'], loft: ['ლოფტი', 'Loft grid'] },
  mirror: { rect: ['მართკუთხა', 'Rectangle'], rounded: ['მომრგვალებული', 'Rounded'], oval: ['ოვალური', 'Oval'], arch: ['თაღოვანი', 'Arch'] },
  railing: { standoff: ['წერტილოვანი სამაგრი', 'Point fixing'], channel: ['ალუმინის არხი', 'Base channel'], spigot: ['სპიგოტები', 'Spigots'] },
};

/* ---------------- choices ---------------- */
const SW = (a, b) => `linear-gradient(135deg,${a},${b})`;
const GLASS_TYPES = [
  { v: 'laminated', ka: 'ლამექსი', en: 'Laminated', dka: 'დაზიანების შემთხვევაში არ იმსხვრევა, მხოლოდ იბზარება.', den: 'If damaged it does not shatter — it only cracks.' },
  { v: 'tempered', ka: 'ნაწრთობი', en: 'Tempered', dka: 'დაზიანების შემთხვევაში მცირე ფრაგმენტებად იმსხვრევა.', den: 'If damaged it breaks into small, blunt fragments.' },
];
const COLORS = [
  { v: 'clear', ka: 'გამჭვირვალე', en: 'Clear', sw: SW('#e9f7f5', '#9fcfc9') },
  { v: 'black', ka: 'შავი', en: 'Black', sw: SW('#55575a', '#111213') },
  { v: 'brown', ka: 'ყავისფერი', en: 'Brown', sw: SW('#c09a75', '#5a3a22') },
  { v: 'satin', ka: 'სატინა', en: 'Satin', sw: SW('#f6f8f8', '#c3cacc') },
  { v: 'green', ka: 'მწვანე', en: 'Green', sw: SW('#bfe3cf', '#2f6c4e') },
  { v: 'fluted', ka: 'გოფრირებული', en: 'Fluted', sw: 'repeating-linear-gradient(90deg,#e6f1f0 0 3px,#a6bcbb 3px 6px)' },
  { v: 'blue', ka: 'ლურჯი', en: 'Blue', sw: SW('#c2d6f2', '#23508e') },
  { v: 'white', ka: 'თეთრი', en: 'White', sw: SW('#ffffff', '#dcdcd8') },
];
const FINISHES = [
  { v: 'chrome', ka: 'ქრომი', en: 'Chrome', sw: 'linear-gradient(135deg,#ffffff,#9da1a6 55%,#e9ebee)' },
  { v: 'black', ka: 'შავი მატოვი', en: 'Matte black', sw: SW('#3a3a3c', '#0c0c0d') },
  { v: 'gold', ka: 'ოქროსფერი', en: 'Gold', sw: SW('#f3d9a4', '#a67c3f') },
  { v: 'silver', ka: 'ვერცხლისფერი', en: 'Silver', sw: SW('#eceef0', '#9b9fa4') },
  { v: 'graphite', ka: 'გრაფიტი', en: 'Graphite', sw: SW('#7b7e83', '#36383c') },
  { v: 'nickel', ka: 'ბრაშირებული ნიკელი', en: 'Brushed nickel', sw: 'repeating-linear-gradient(90deg,#d6d0c4 0 2px,#b4ad9f 2px 4px)' },
  { v: 'copper', ka: 'სპილენძისფერი', en: 'Copper', sw: SW('#e6a57a', '#8a4d2a') },
];
const pick = (list, keys) => keys.map(k => list.find(x => x.v === k));
const LISTS = {
  thickness: {
    shower: [6, 8, 10].map(v => ({ v, ka: `${v} მმ`, en: `${v} mm` })),
    partition: [8, 10, 12].map(v => ({ v, ka: `${v} მმ`, en: `${v} mm` })),
    mirror: [4, 5, 6].map(v => ({ v, ka: `${v} მმ`, en: `${v} mm` })),
    railing: [['88', '8.8.2', '17.5'], ['1010', '10.10.2', '21.5'], ['1212', '12.12.2', '25.5']].map(([v, n, mm]) => ({ v, ka: n, en: n, dka: `ლამინირებული · ${mm} მმ`, den: `Laminated · ${mm} mm` })),
  },
  color: { shower: COLORS, partition: COLORS, railing: pick(COLORS, ['clear', 'satin', 'black', 'brown', 'white']) },
  finish: {
    shower: FINISHES,
    partition: [{ v: 'black', ka: 'შავი მატოვი', en: 'Matte black', sw: SW('#3a3a3c', '#0c0c0d') }, { v: 'white', ka: 'თეთრი', en: 'White', sw: SW('#ffffff', '#d6d4cf') }, { v: 'silver', ka: 'ალუმინი', en: 'Aluminium', sw: SW('#eceef0', '#9b9fa4') }, { v: 'graphite', ka: 'გრაფიტი', en: 'Graphite', sw: SW('#7b7e83', '#36383c') }, { v: 'gold', ka: 'ოქროსფერი', en: 'Gold', sw: SW('#f3d9a4', '#a67c3f') }],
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
  { v: 'silver', ka: 'ვერცხლისფერი', en: 'Silver', sw: SW('#f4f6f7', '#9aa2a8') },
  { v: 'graphite', ka: 'გრაფიტი', en: 'Graphite', sw: SW('#7d8389', '#2f3337') },
  { v: 'bronze', ka: 'ბრინჯაოსფერი', en: 'Bronze', sw: SW('#d6b08a', '#6a4a30') },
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
];
const YESNO = [{ v: true, ka: 'დიახ', en: 'Yes' }, { v: false, ka: 'არა', en: 'No' }];

/* ---------------- questions ---------------- */
const Q = {
  glassType: { ka: 'შეარჩიე სასურველი მინის ტიპი', en: 'Choose the glass type', short: ['მინის ტიპი', 'Glass type'], list: () => GLASS_TYPES, kind: 'cards' },
  color: { ka: 'შეარჩიე სასურველი მინის ფერი', en: 'Choose the glass colour', short: ['ფერი', 'Colour'], list: p => LISTS.color[p], kind: 'swatch' },
  thickness: { ka: 'შეარჩიე შუშის სისქე', en: 'Choose the glass thickness', short: ['სისქე', 'Thickness'], list: p => LISTS.thickness[p], kind: p => p === 'railing' ? 'cards' : 'chips' },
  hw: { ka: 'გსურთ ფურნიტურის დამატება?', en: 'Would you like to add hardware?', short: ['ფურნიტურა', 'Hardware'], list: () => YESNO, kind: 'chips' },
  finish: { ka: p => ({ partition: 'შეარჩიე პროფილის ფერი', railing: 'შეარჩიე მეტალის ფერი' }[p] || 'შეარჩიე ფურნიტურის ფერი'), en: p => ({ partition: 'Choose the profile colour', railing: 'Choose the metal finish' }[p] || 'Choose the hardware finish'), short: ['ფურნიტურის ფერი', 'Finish'], list: p => LISTS.finish[p], kind: 'swatch' },
  door: { ka: 'შეარჩიე კარის ტიპი', en: 'Choose the door', short: ['კარი', 'Door'], list: () => DOORS, kind: 'cards' },
  tone: { ka: 'შეარჩიე სარკის ტონი', en: 'Choose the mirror tone', short: ['ტონი', 'Tone'], list: () => TONES, kind: 'swatch' },
  led: { ka: 'გსურთ LED განათება?', en: 'Would you like LED backlighting?', short: ['LED განათება', 'LED'], list: () => YESNO, kind: 'chips' },
  ledTemp: { ka: 'შეარჩიე განათების ტონი', en: 'Choose the light colour', short: ['განათების ტონი', 'Light colour'], list: () => LEDTEMPS, kind: 'swatch' },
  frame: { ka: 'შეარჩიე ჩარჩო', en: 'Choose the frame', short: ['ჩარჩო', 'Frame'], list: () => FRAMES, kind: 'swatch' },
  antifog: { ka: 'გსურთ ანტი-ორთქლის ფუნქცია?', en: 'Add anti-fog heating?', short: ['ანტი-ორთქლი', 'Anti-fog'], list: () => YESNO, kind: 'chips' },
  placement: { ka: 'სად დამონტაჟდება მოაჯირი?', en: 'Where will the railing go?', short: ['განთავსება', 'Placement'], list: () => PLACEMENTS, kind: 'cards' },
  rail: { ka: 'გსურთ სახელურის დამატება?', en: 'Add a handrail?', short: ['სახელური', 'Handrail'], list: () => RAILS, kind: 'chips' },
  size: { ka: p => p === 'railing' ? 'შეარჩიე მოაჯირის ზომა' : p === 'mirror' ? 'შეარჩიე სარკის ზომა' : 'შეარჩიე შუშის ზომა', en: p => p === 'railing' ? 'Choose the railing size' : p === 'mirror' ? 'Choose the mirror size' : 'Choose the glass size', kind: 'size' },
};
const FLOWS = {
  shower: (t) => t === 'walkin' ? ['glassType', 'color', 'thickness', 'hw', 'finish', 'size'] : ['glassType', 'color', 'thickness', 'finish', 'size'],
  partition: () => ['glassType', 'color', 'thickness', 'door', 'finish', 'size'],
  mirror: () => ['tone', 'thickness', 'led', 'ledTemp', 'frame', 'antifog', 'size'],
  railing: () => ['placement', 'thickness', 'color', 'rail', 'finish', 'size'],
};

/* ---------------- placeholder pricing ---------------- */
const COLOR_ADD = { clear: 0, black: 90, brown: 90, satin: 60, green: 80, fluted: 140, blue: 90, white: 70 };   // per m²
const PRICE = {
  shower(s, w, h) {
    const G = { tempered: { 6: 180, 8: 230, 10: 280 }, laminated: { 6: 260, 8: 320, 10: 390 } };
    const HW = { hinged: 420, walkin: 240, sliding: 690, pivot: 560, ushape: 820, niche: 480, pentagon: 760, bathscreen: 300 };
    const FIN = { chrome: 1, black: 1.15, gold: 1.35, silver: 1.05, graphite: 1.2, nickel: 1.25, copper: 1.3 };
    const INS = { hinged: 220, walkin: 200, sliding: 240, pivot: 240, ushape: 280, niche: 220, pentagon: 280, bathscreen: 150 };
    const D = 0.9, area = { hinged: (w + D) * h, walkin: w * h, sliding: w * 1.1 * h + (D - 0.05) * h, pivot: (w + D) * h, ushape: (w + 2 * D) * h, niche: w * h, pentagon: (0.84 * w + Math.hypot(0.58 * w, 0.58 * w)) * h, bathscreen: w * h }[s.type];
    const A = Math.max(area, 0.8), L = [];
    L.push([T(`მინა: ${nm('glassType', s.glassType)}, ${s.thickness} მმ · ${area.toFixed(2)} მ²`, `Glass: ${nm('glassType', s.glassType)}, ${s.thickness} mm · ${area.toFixed(2)} m²`), A * G[s.glassType][s.thickness]]);
    if (COLOR_ADD[s.color]) L.push([T(`ფერი: ${nm('color', s.color)}`, `Colour: ${nm('color', s.color)}`), A * COLOR_ADD[s.color]]);
    if (s.hw) L.push([T(`ფურნიტურა: ${nm('finish', s.finish)}`, `Hardware: ${nm('finish', s.finish)}`), HW[s.type] * FIN[s.finish]]);
    else if (s.type === 'walkin') L.push([T('ალუმინის იატაკის პროფილი', 'Aluminium floor profile'), 90]);
    L.push([T('მიტანა და მონტაჟი', 'Delivery & installation'), INS[s.type]]);
    return L;
  },
  partition(s, w, h) {
    const G = { tempered: { 8: 230, 10: 280, 12: 340 }, laminated: { 8: 320, 10: 390, 12: 460 } };
    const SYS = { frameless: 110, slim: 170, loft: 170 }, FIN = { black: 1.1, white: 1.1, silver: 1, graphite: 1.15, gold: 1.3 };
    const DOOR = { none: 0, swing: 950, sliding: 1350, double: 1700 };
    const area = w * h, L = [];
    L.push([T(`მინა: ${nm('glassType', s.glassType)}, ${s.thickness} მმ · ${area.toFixed(2)} მ²`, `Glass: ${nm('glassType', s.glassType)}, ${s.thickness} mm · ${area.toFixed(2)} m²`), area * G[s.glassType][s.thickness]]);
    if (COLOR_ADD[s.color]) L.push([T(`ფერი: ${nm('color', s.color)}`, `Colour: ${nm('color', s.color)}`), area * COLOR_ADD[s.color]]);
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
    const RAIL = { none: 0, cap: 110, round: 150 }, FIN = { chrome: 1, black: 1.12, gold: 1.35, graphite: 1.2, nickel: 1.25 };
    const k = s.placement === 'stair' ? 1.1 : 1, L = [];
    L.push([T(`მინა ${nm('thickness', s.thickness)} · ${area.toFixed(2)} მ²`, `Glass ${nm('thickness', s.thickness)} · ${area.toFixed(2)} m²`), Math.max(area, 0.8) * (G[s.thickness] + (COLOR_ADD[s.color] || 0)) * k]);
    L.push([T(`სამაგრი: ${tn(s)} · ${w.toFixed(1)} მ`, `Mounting: ${tn(s)} · ${w.toFixed(1)} m`), w * MOUNT[s.type] * FIN[s.finish]]);
    if (RAIL[s.rail]) L.push([T(`სახელური: ${nm('rail', s.rail)}`, `Handrail: ${nm('rail', s.rail)}`), w * RAIL[s.rail] * FIN[s.finish] * k]);
    L.push([T('მიტანა და მონტაჟი', 'Delivery & installation'), Math.max(180, w * 65)]);
    return L;
  },
};

/* ---------------- state ---------------- */
const params = new URLSearchParams(location.search);
const product = PRODUCT_NAMES[params.get('product')] ? params.get('product') : 'shower';
const type = TYPES[product].includes(params.get('type')) ? params.get('type') : (product === 'shower' ? 'walkin' : TYPES[product][0]);
const S = { product, type, w: 0, h: 0 };
if (product === 'shower' && type !== 'walkin') S.hw = true;
const sz = () => sizeRange(product, type, S);
S.w = sz().w[2]; S.h = sz().h[2];
const flow = () => FLOWS[product](type).filter(k => !(k === 'finish' && S.hw === false) && !(k === 'ledTemp' && S.led === false));
let step = 0, done = false;

const listOf = (key) => Q[key].list ? Q[key].list(product) : [];
const nm = (key, v) => { const c = listOf(key).find(x => x.v === v); return c ? T(c.ka, c.en) : ''; };
const tn = () => T(...TYPE_NAMES[product][type]);
const qText = (key, lang) => { const v = Q[key][lang]; return typeof v === 'function' ? v(product) : v; };

$('#sbType').innerHTML = tn();
$('#sbProduct').innerHTML = T(...PRODUCT_NAMES[product]);
$('#sbBackLink').href = `products.html#${product}`;
document.title = `${TYPE_NAMES[product][type][0]} · ${PRODUCT_NAMES[product][0]} · 3D — Glass Studio`;

/* ---------------- 3D ---------------- */
let studio = null;
const stageEl = $('#sbStage');
try {
  studio = new Studio($('#sbCanvas'));
  studio.setProduct(product, type, product === 'railing' ? { placement: 'stair', rail: 'none' } : product === 'partition' ? { door: 'none' } : {});
  studio.set(map3d(S)); studio.snap();
  studio.start();
  new ResizeObserver(() => studio.resize()).observe($('#sbCanvas'));
  requestAnimationFrame(() => $('#sbLoading').classList.add('gone'));
  studio.onFrame = placeDims;
} catch (e) {
  console.warn('3D unavailable', e);
  stageEl.classList.add('no3d');
  $('#sbLoading').innerHTML = T('3D ამ მოწყობილობაზე მიუწვდომელია — კითხვებს მაინც შეგიძლია უპასუხო.', '3D is not available on this device — you can still answer the questions.');
}

/* answers → what the 3D scene shows */
function map3d(s) {
  const base = { w: s.w / 100, h: s.h / 100 };
  if (product === 'shower') return { ...base, glassP: s.glassType ? 1 : 0, look: s.color || 'clear', t: (s.thickness || 8) / 1000, hwP: s.hw && s.glassType ? 1 : 0, finish: s.finish || 'chrome' };
  if (product === 'partition') return { ...base, glassP: s.glassType ? 1 : 0, look: s.color || 'clear', t: (s.thickness || 10) / 1000, hwP: s.glassType ? 1 : 0, finish: s.finish || 'black', door: s.door || 'none' };
  if (product === 'mirror') {
    const fr = s.frame && s.frame !== 'none';
    return { ...base, glassP: s.tone ? 1 : 0, tone: s.tone || 'silver', t: (s.thickness || 5) / 1000, ledP: s.led ? 1 : 0, temp: s.ledTemp || 'warm', frame: s.frame || 'none', hwP: fr ? 1 : 0, finish: fr ? s.frame : 'black' };
  }
  return { ...base, placement: s.placement || 'stair', glassP: s.thickness ? 1 : 0, t: RAIL_T[s.thickness || '1010'], look: s.color || 'clear', hwP: s.thickness ? 1 : 0, rail: s.rail || 'none', finish: s.finish || 'chrome' };
}
function apply3d(preview = {}) { if (studio) studio.set(map3d({ ...S, ...preview })); }

/* width/height labels pinned to the product */
const dimW = $('#dimW'), dimH = $('#dimH');
function placeDims() {
  const p = studio.labelPoints();
  const shown = !!p && studio.disp.glassP > 0.5;
  stageEl.classList.toggle('dims-on', shown);
  if (!shown) return;
  const u = GS.lang === 'en' ? 'cm' : 'სმ';
  dimW.textContent = `${p.wv} ${u}`; dimH.textContent = `${p.hv} ${u}`;
  dimW.style.transform = `translate(${p.w.x}px, ${p.w.y}px) translate(-50%, -50%)`;
  dimH.style.transform = `translate(${p.h.x}px, ${p.h.y}px) translate(-50%, -50%)`;
}

/* ---------------- UI ---------------- */
const qEl = $('#sbQ'), next = $('#sbNext'), prev = $('#sbPrev');

function chips() {
  const out = [];
  flow().forEach(k => {
    if (k === 'size' || S[k] === undefined || S[k] === null) return;
    if (typeof S[k] === 'boolean') { if (S[k] && k !== 'hw') out.push(T(...Q[k].short)); else if (!S[k] && k === 'hw') out.push(T('ფურნიტურის გარეშე', 'No hardware')); return; }
    out.push(nm(k, S[k]));
  });
  $('#sbChips').innerHTML = out.filter(Boolean).map(c => `<span class="glass">${c}</span>`).join('');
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
  const kind = typeof q.kind === 'function' ? q.kind(product) : q.kind;
  let body = '';
  if (kind === 'size') {
    const r = sz();
    body = `<div class="sb-size">${['w', 'h'].map(k => {
      const [mn, mx] = r[k];
      const lab = k === 'w' ? (product === 'railing' ? T('სიგრძე', 'Length') : T('სიგანე', 'Width')) : T('სიმაღლე', 'Height');
      return `<div class="dim" data-k="${k}">
        <div class="dim-head"><label for="r-${k}">${lab}</label><span>${mn}–${mx} ${T('სმ', 'cm')}</span></div>
        <div class="dim-row">
          <input id="r-${k}" type="range" min="${mn}" max="${mx}" step="1" value="${S[k]}">
          <div class="numbox"><input type="number" min="${mn}" max="${mx}" value="${S[k]}" inputmode="numeric" aria-label="${k === 'w' ? 'Width (cm)' : 'Height (cm)'}"><span>${T('სმ', 'cm')}</span></div>
        </div></div>`;
    }).join('')}<p class="hint">${T('ზომა იცვლება 3D-ში რეალურ დროში.', 'The size updates live in 3D.')}</p></div>`;
  } else {
    body = `<div class="sb-choices k-${kind}">${listOf(key).map((c, i) => `<button type="button" class="sb-c" data-v="${String(c.v)}" aria-pressed="${S[key] === c.v}" style="--i:${i}">
        ${c.sw ? `<i class="sw" style="background:${c.sw}"></i>` : ''}
        <strong>${T(c.ka, c.en)}</strong>
        ${c.dka ? `<small>${T(c.dka, c.den)}</small>` : ''}
        ${key === 'glassType' ? `<span class="gt-ico gt-${c.v}"></span>` : ''}
      </button>`).join('')}</div>`;
  }
  qEl.innerHTML = `<span class="eyebrow">${T('კითხვა', 'Question')} ${step + 1}</span><h2 class="h-m">${T(qText(key, 'ka'), qText(key, 'en'))}</h2>${body}`;
  qEl.classList.remove('in'); void qEl.offsetWidth; qEl.classList.add('in');
  next.hidden = kind !== 'size';
  next.innerHTML = T('ფასის გამოთვლა →', 'Calculate price →');
  if (kind === 'size') bindSize(); else bindChoices(key);
}

const parseV = (key, raw) => raw === 'true' ? true : raw === 'false' ? false : (key === 'thickness' && product !== 'railing') ? +raw : raw;

function bindChoices(key) {
  qEl.querySelectorAll('.sb-c').forEach(b => {
    const v = parseV(key, b.dataset.v);
    b.addEventListener('pointerenter', () => apply3d({ [key]: v }));
    b.addEventListener('pointerleave', () => apply3d());
    b.addEventListener('click', () => {
      S[key] = v;
      if (key === 'hw' && !v) S.finish = null;
      if (key === 'led' && !v) S.ledTemp = null;
      if (key === 'placement') { const r = sz(); S.w = r.w[2]; S.h = r.h[2]; }
      qEl.querySelectorAll('.sb-c').forEach(x => x.setAttribute('aria-pressed', x === b));
      apply3d(); chips();
      clearTimeout(bindChoices.t);
      bindChoices.t = setTimeout(() => { step = Math.min(step + 1, flow().length - 1); render(); }, 520);
    });
  });
}

function bindSize() {
  const r = sz();
  const sync = () => qEl.querySelectorAll('input[type=range]').forEach(x => x.style.setProperty('--p', ((x.value - x.min) / (x.max - x.min) * 100).toFixed(1) + '%'));
  const setDim = (k, v, from) => {
    const [mn, mx] = r[k];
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
  if (done) { done = false; step = flow().length - 1; } else step = Math.max(0, step - 1);
  render();
});

/* ---------------- result ---------------- */
function renderResult() {
  const lines = PRICE[product](S, S.w / 100, S.h / 100);
  const total = Math.round(lines.reduce((a, l) => a + l[1], 0) / 10) * 10;
  next.hidden = true;
  const rows = [[T('ტიპი', 'Type'), tn()]];
  flow().forEach(k => {
    if (k === 'size') return;
    const v = S[k];
    rows.push([T(...Q[k].short), typeof v === 'boolean' ? (v ? T('დიახ', 'Yes') : T('არა', 'No')) : nm(k, v)]);
  });
  rows.push([T('ზომა', 'Size'), `${S.w} × ${S.h} ${T('სმ', 'cm')}`]);
  qEl.innerHTML = `
    <span class="eyebrow">${T(`შენი ${PRODUCT_NAMES[product][0].toLowerCase()}`, `Your ${PRODUCT_NAMES[product][1].toLowerCase()}`)}</span>
    <h2 class="h-m">${T('სავარაუდო ღირებულება', 'Estimated price')}</h2>
    <div class="sb-total"><b id="sbTotal"></b><i class="caret"></i></div>
    <p class="sb-note">${T('მითითებული ფასი საორიენტაციოა, და შესაძლოა შეიცვალოს. ზუსტი ღირებულების დასადგენად, გთხოვთ, <a href="contact.html">დაგვიკავშირდეთ</a>.', 'The price shown is an estimate and may change. For an exact price, please <a href="contact.html">contact us</a>.')}</p>
    <dl class="sb-sum">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    <ul class="lines">${lines.map(([l, v]) => `<li><span>${l}</span><b>${money(v)}</b></li>`).join('')}</ul>
    <p class="muted small">${T('ფასები მოიცავს დღგ-ს.', 'Prices include VAT.')}</p>
    <form class="sb-order" id="sbOrder" novalidate>
      <div class="fld"><label for="so-n">${T('სახელი', 'Name')}</label><input id="so-n" name="name" required autocomplete="name"></div>
      <div class="fld"><label for="so-p">${T('ტელეფონი', 'Phone')}</label><input id="so-p" name="phone" type="tel" required autocomplete="tel"></div>
      <button class="btn btn-solid" type="submit">${T('შეკვეთა', 'Order')}</button>
    </form>
    <div class="sb-again"><button type="button" class="link" id="sbRestart">${T('თავიდან დაწყება', 'Start over')}</button><a class="link" href="products.html#${product}">${T('სხვა ტიპი', 'Another type')}</a></div>`;
  qEl.classList.remove('in'); void qEl.offsetWidth; qEl.classList.add('in');

  const txt = money(total), el = $('#sbTotal');
  let i = 0;
  clearInterval(renderResult.t);
  renderResult.t = setInterval(() => { el.textContent = txt.slice(0, ++i); if (i >= txt.length) clearInterval(renderResult.t); }, 85);

  $('#sbRestart').addEventListener('click', () => {
    Object.keys(S).forEach(k => { if (!['product', 'type', 'w', 'h'].includes(k)) delete S[k]; });
    if (product === 'shower' && type !== 'walkin') S.hw = true;
    const r = sz(); S.w = r.w[2]; S.h = r.h[2];
    done = false; step = 0; apply3d(); render();
  });
  $('#sbOrder').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    if (!f.reportValidity()) return;
    // NOTE: no backend yet — connect this payload to email / CRM.
    console.info('Glass Studio order', { ...S, total, customer: Object.fromEntries(new FormData(f)) });
    f.outerHTML = `<p class="sb-ok">${T('მადლობა! მენეჯერი დაგიკავშირდებათ 1 სამუშაო საათში.', 'Thank you! A manager will call you within one business hour.')}</p>`;
  });
}

document.addEventListener('gs:lang', () => { render(); $('#sbType').innerHTML = tn(); });
render();
