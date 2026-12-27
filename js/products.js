/* Products page: 2×2 product squares; clicking one drops down its types.
   Every type has a ready-made picture (assets/img/types/<product>-<type>.webp) and opens in the 3D builder. */
import { TYPE_NAMES } from './catalog.js';

const T = (ka, en) => window.GS.T(ka, en);

const FALLBACK = { shower: 'r-shower.webp', partition: 'r-partition.webp', mirror: 'r-mirror.webp', railing: 'r-railing.webp' };
const TITLES = {
  shower: ['აირჩიე საშხაპის ტიპი', 'Choose a shower type', 'არჩეული ტიპი გაიხსნება 3D-ში — შენ თვითონ ააწყობ საშხაპეს.', 'Your chosen type opens in 3D — you build the shower yourself.'],
  partition: ['აირჩიე ტიხრის სისტემა', 'Choose a partition system', 'არჩეული სისტემა გაიხსნება 3D-ში — მინას, კარსა და ზომას თვითონ შეარჩევ.', 'Your system opens in 3D — pick the glass, door and size yourself.'],
  mirror: ['აირჩიე სარკის ფორმა', 'Choose a mirror shape', 'არჩეული ფორმა გაიხსნება 3D-ში — ტონს, LED-ს, ჩარჩოსა და ზომას თვითონ შეარჩევ.', 'Your shape opens in 3D — pick the tone, LED, frame and size yourself.'],
  railing: ['აირჩიე სამაგრი სისტემა', 'Choose a mounting system', 'არჩეული სისტემა გაიხსნება 3D-ში — კიბეზე ან აივანზე.', 'Your system opens in 3D — on a staircase or a balcony.'],
};

const grid = document.getElementById('pgrid');
const tiles = [...grid.querySelectorAll('.ptile')];
let open = null;

/* scroll the products to the top of the screen */
function bring() {
  const y = grid.getBoundingClientRect().top + scrollY - 96;
  GS.scrollTo ? GS.scrollTo(y, { offset: 0 }) : scrollTo({ top: y, behavior: reduceMotion ? 'auto' : 'smooth' });
}
function drawerFor(tile) { return document.getElementById(tile.getAttribute('aria-controls')); }

function fill(drawer, p) {
  const [tka, ten, dka, den] = TITLES[p], types = Object.entries(TYPE_NAMES[p]);
  const items = types.map(([k, [ka, en]], i) => `<a class="ttile" href="builder.html?product=${p}&type=${k}" style="--i:${i}">
    <span class="tt-ph"><img src="assets/img/types/${p}-${k}.webp" width="560" height="560" decoding="async" alt=""><span class="tt-3d">3D</span></span>
    <span class="tt-name"><b>${String(i + 1).padStart(2, '0')}</b>${T(ka, en)}</span></a>`).join('');
  drawer.style.setProperty('--ax', '50%');
  drawer.querySelector('.pd-body').innerHTML = `
    <div class="pd-head"><div><h3>${T(tka, ten)}</h3><p>${T(dka, den)}</p></div>
      <button class="pd-close" type="button" aria-label="Close">×</button></div>
    <div class="tt-grid tt-${types.length}">${items}</div>`;
  drawer.querySelector('.pd-close').addEventListener('click', () => toggle(null));
  showPictures(drawer, p);
}

/* opening a product: the others step away, the chosen one becomes a banner
   with its types dropped down underneath (animated with View Transitions) */
tiles.forEach((t, i) => t.style.setProperty('--vtn', 'ptile-' + i));
grid.querySelectorAll('.pdrawer').forEach((d, i) => d.style.setProperty('--vtd', 'pdrawer-' + i));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function toggle(tile, scroll = true, animate = true) {
  const same = tile && open === tile;
  const close = !tile || same;
  const apply = () => {
    tiles.forEach(t => { t.setAttribute('aria-expanded', 'false'); t.classList.remove('sel'); });
    grid.querySelectorAll('.pdrawer').forEach(d => d.classList.remove('open'));
    grid.classList.toggle('focus', !close);
    if (close) { open = null; return; }
    open = tile;
    const p = tile.dataset.p, drawer = drawerFor(tile);
    fill(drawer, p);
    tile.setAttribute('aria-expanded', 'true');
    tile.classList.add('sel');
  };
  const after = () => {
    if (close) { history.replaceState(null, '', location.pathname); return; }
    const drawer = drawerFor(tile);
    requestAnimationFrame(() => drawer.classList.add('open'));
    history.replaceState(null, '', '#' + tile.dataset.p);
    if (scroll) bring();
  };
  if (animate && document.startViewTransition && !reduceMotion) {
    const vt = document.startViewTransition(apply);
    vt.ready.catch(() => {}); vt.finished.catch(() => {});
    vt.updateCallbackDone.then(after, after);
  }
  else { apply(); after(); }
}
tiles.forEach(t => t.addEventListener('click', () => toggle(t)));

/* ---- type pictures: fade in when loaded; a missing one falls back to the product photo ---- */
function showPictures(drawer, p) {
  const done = [...drawer.querySelectorAll('.tt-ph img')].map(img => new Promise(settled => {
    img.onload = () => { img.closest('.tt-ph').classList.add('ready'); settled(); };
    img.onerror = () => { img.onerror = settled; img.src = `assets/img/${FALLBACK[p]}`; };
  }));
  Promise.all(done).then(() => { if (drawer.isConnected) prefetchEngine(); });
}

/* ---- the builder opens faster: its 3D engine is fetched while the visitor chooses,
   and the builder page itself as soon as a type is pointed at ---- */
const prefetched = new Set();
function prefetch(href, attrs = {}) {
  if (prefetched.has(href)) return;
  prefetched.add(href);
  document.head.append(Object.assign(document.createElement('link'), { rel: 'prefetch', ...attrs, href }));
}
function prefetchEngine() {
  const net = navigator.connection;
  if (net && (net.saveData || /2g/.test(net.effectiveType))) return;
  (window.requestIdleCallback || setTimeout)(() => prefetch('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js', { as: 'script', crossOrigin: '' }));
}
const intent = (e) => { const a = e.target.closest?.('.ttile'); if (a) prefetch(a.href); };
['pointerover', 'touchstart', 'focusin'].forEach(type => grid.addEventListener(type, intent, { passive: true }));

/* open from #hash (home page links) */
const asked = () => tiles.find(t => t.dataset.p === location.hash.slice(1));
const start = asked();
// arriving with #shower etc. opens that product straight away (no transition while the page is still loading)
if (start) toggle(start, false, false);
addEventListener('load', () => { if (start && open === start) setTimeout(bring, 150); });
// product links in the footer of this very page
addEventListener('hashchange', () => { const t = asked(); if (t && t !== open) toggle(t); });
document.addEventListener('click', (e) => { const a = e.target.closest('a[href*="#"]'); if (open && a && a.pathname === location.pathname && a.hash === '#' + open.dataset.p) { e.preventDefault(); bring(); } });
