/* Products page: 2×2 product squares; clicking one drops down its types.
   Shower types get thumbnails rendered live from the 3D studio. */
const T = (ka, en) => window.GS.T(ka, en);

const SHOWER = [
  ['hinged', 'ანჯამიანი', 'Hinged'],
  ['walkin', 'Walk-in პანელი', 'Walk-in panel'],
  ['sliding', 'გასაწევი', 'Sliding'],
  ['pivot', 'პივოტური', 'Pivot'],
  ['ushape', 'U-ფორმის', 'U-shaped'],
  ['niche', 'ნიშაში განთავსებული', 'In-niche'],
  ['pentagon', 'ხუთკუთხა', 'Pentagonal'],
  ['bathscreen', 'აბაზანის ტიხარი', 'Bath screen'],
];
/* simple line drawings for the non-shower types */
const S = (d) => `<svg viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round">${d}</svg>`;
const ICONS = {
  frameless: S('<path d="M14 104h92M20 18h80"/><rect x="22" y="20" width="36" height="82" fill="rgba(168,223,226,.12)"/><rect x="62" y="20" width="36" height="82" fill="rgba(168,223,226,.12)"/>'),
  slim: S('<rect x="18" y="16" width="84" height="88" stroke-width="3"/><path d="M46 16v88M74 16v88" stroke-width="3"/><rect x="20" y="18" width="80" height="84" fill="rgba(168,223,226,.12)" stroke="none"/>'),
  loft: S('<rect x="18" y="16" width="84" height="88" stroke-width="3"/><path d="M46 16v88M74 16v88M18 45h84M18 75h84" stroke-width="2.4"/><rect x="20" y="18" width="80" height="84" fill="rgba(168,223,226,.12)" stroke="none"/>'),
  rect: S('<rect x="24" y="22" width="72" height="56" fill="rgba(220,230,235,.14)"/><path d="M40 100h40M60 78v22" opacity=".5"/>'),
  rounded: S('<rect x="24" y="22" width="72" height="56" rx="14" fill="rgba(220,230,235,.14)"/><path d="M40 100h40M60 78v22" opacity=".5"/>'),
  oval: S('<ellipse cx="60" cy="52" rx="32" ry="38" fill="rgba(220,230,235,.14)"/><path d="M40 104h40" opacity=".5"/>'),
  arch: S('<path d="M30 92V48a30 30 0 0 1 60 0v44z" fill="rgba(220,230,235,.14)"/><path d="M40 104h40" opacity=".5"/>'),
  standoff: S('<path d="M10 100l100-60" opacity=".5"/><path d="M18 58l84-50v38l-84 50z" fill="rgba(168,223,226,.12)"/><circle cx="30" cy="92" r="4" fill="currentColor"/><circle cx="90" cy="56" r="4" fill="currentColor"/>'),
  channel: S('<path d="M8 96h104"/><rect x="14" y="86" width="92" height="10" fill="currentColor" opacity=".7"/><rect x="18" y="30" width="84" height="56" fill="rgba(168,223,226,.12)"/>'),
  spigot: S('<path d="M8 100h104"/><rect x="18" y="26" width="84" height="56" fill="rgba(168,223,226,.12)"/><path d="M36 82v18M84 82v18" stroke-width="6"/>'),
};
const OTHER = {
  partition: [['frameless', 'უჩარჩო', 'Frameless', 'buy.html?p=partition&sys=frameless'], ['slim', 'თხელი პროფილი', 'Slim profile', 'buy.html?p=partition&sys=slim'], ['loft', 'ლოფტი (ბადე)', 'Loft grid', 'buy.html?p=partition&sys=loft']],
  mirror: [['rect', 'მართკუთხა', 'Rectangle', 'buy.html?p=mirror&shape=rect'], ['rounded', 'მომრგვალებული', 'Rounded', 'buy.html?p=mirror&shape=rounded'], ['oval', 'ოვალური', 'Oval / round', 'buy.html?p=mirror&shape=oval'], ['arch', 'თაღოვანი', 'Arch', 'buy.html?p=mirror&shape=arch']],
  railing: [['standoff', 'წერტილოვანი სამაგრი', 'Point fixing', 'buy.html?p=railing&mount=standoff'], ['channel', 'ალუმინის არხი', 'Base channel', 'buy.html?p=railing&mount=channel'], ['spigot', 'სპიგოტები', 'Spigots', 'buy.html?p=railing&mount=spigot']],
};
const TITLES = {
  shower: ['აირჩიე საშხაპის ტიპი', 'Choose a shower type', 'არჩეული ტიპი გაიხსნება 3D-ში — შენ თვითონ ააწყობ საშხაპეს.', 'Your chosen type opens in 3D — you build the shower yourself.'],
  partition: ['აირჩიე ტიხრის სისტემა', 'Choose a partition system', 'ზომა, მინა და კარი — კალკულატორში.', 'Size, glass and door — in the calculator.'],
  mirror: ['აირჩიე სარკის ფორმა', 'Choose a mirror shape', 'LED, ჩარჩო და ზომა — კალკულატორში.', 'LED, frame and size — in the calculator.'],
  railing: ['აირჩიე სამაგრი სისტემა', 'Choose a mounting system', 'სიგრძე, სიმაღლე და სახელური — კალკულატორში.', 'Length, height and handrail — in the calculator.'],
};

const grid = document.getElementById('pgrid');
const tiles = [...grid.querySelectorAll('.ptile')];
let open = null;

function drawerFor(tile) { return document.getElementById(tile.getAttribute('aria-controls')); }

function fill(drawer, p) {
  const [tka, ten, dka, den] = TITLES[p];
  let items;
  if (p === 'shower') {
    items = SHOWER.map(([k, ka, en], i) => `<a class="ttile" href="shower.html?type=${k}" style="--i:${i}">
      <span class="tt-ph"><img data-thumb="${k}" alt=""><span class="tt-3d">3D</span></span>
      <span class="tt-name"><b>${String(i + 1).padStart(2, '0')}</b>${T(ka, en)}</span></a>`).join('');
  } else {
    items = OTHER[p].map(([k, ka, en, href], i) => `<a class="ttile tt-icon" href="${href}" style="--i:${i}">
      <span class="tt-ph">${ICONS[k]}</span>
      <span class="tt-name"><b>${String(i + 1).padStart(2, '0')}</b>${T(ka, en)}</span></a>`).join('');
  }
  drawer.style.setProperty('--ax', '50%');
  drawer.querySelector('.pd-body').innerHTML = `
    <div class="pd-head"><div><h3>${T(tka, ten)}</h3><p>${T(dka, den)}</p></div>
      <button class="pd-close" type="button" aria-label="Close">×</button></div>
    <div class="tt-grid ${p === 'shower' ? 'tt-8' : ''}">${items}</div>`;
  drawer.querySelector('.pd-close').addEventListener('click', () => toggle(null));
  if (p === 'shower') loadThumbs(drawer);
}

/* opening a product: the others step away, the chosen one becomes a banner
   with its types dropped down underneath (animated with View Transitions) */
tiles.forEach((t, i) => t.style.setProperty('--vtn', 'ptile-' + i));
grid.querySelectorAll('.pdrawer').forEach((d, i) => d.style.setProperty('--vtd', 'pdrawer-' + i));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function toggle(tile, scroll = true) {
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
    if (scroll) {
      const y = grid.getBoundingClientRect().top + scrollY - 96;
      GS.scrollTo ? GS.scrollTo(y, { offset: 0 }) : scrollTo({ top: y, behavior: 'smooth' });
    }
  };
  if (document.startViewTransition && !reduceMotion) {
    const vt = document.startViewTransition(apply);
    vt.ready.catch(() => {}); vt.finished.catch(() => {});
    vt.updateCallbackDone.then(after, after);
  }
  else { apply(); after(); }
}
tiles.forEach(t => t.addEventListener('click', () => toggle(t)));

/* ---- shower thumbnails from the 3D studio (cached for the session) ---- */
let thumbs = null, thumbsPromise = null;
const KEY = 'gs-shower-thumbs-v3';
function loadThumbs(drawer) {
  const apply = (map) => drawer.querySelectorAll('img[data-thumb]').forEach(img => {
    const src = map && map[img.dataset.thumb];
    img.src = src || 'assets/img/r-shower.jpg';
    img.onload = () => img.closest('.tt-ph').classList.add('ready');
  });
  if (thumbs) return apply(thumbs);
  try { const c = sessionStorage.getItem(KEY); if (c) { thumbs = JSON.parse(c); return apply(thumbs); } } catch (e) {}
  thumbsPromise = thumbsPromise || import('./shower3d.js')
    .then(m => m.renderThumbnails(m.TYPES, 560))
    .then(map => { thumbs = map; try { sessionStorage.setItem(KEY, JSON.stringify(map)); } catch (e) {} return map; })
    .catch(e => { console.warn('3D thumbnails unavailable', e); return null; });
  thumbsPromise.then(map => { if (drawer.isConnected) apply(map || {}); });
}

/* open from #hash (home page links) */
const h = location.hash.slice(1);
const start = tiles.find(t => t.dataset.p === h);
if (start) setTimeout(() => toggle(start, true), 400);
document.addEventListener('gs:lang', () => { if (open) { const o = open; open = null; toggle(o, false); } });
