/* GLASS STUDIO — shared layout + interactions.
   Loaded synchronously at the top of <body> so the header renders with the page. */
(function () {
  const root = document.documentElement;
  let lang = 'ka';
  try { lang = localStorage.getItem('gs-lang') || 'ka'; } catch (e) {}
  root.dataset.lang = lang;
  root.lang = lang;

  const T = (ka, en) => `<span class="l-ka">${ka}</span><span class="l-en">${en}</span>`;
  const ARROW = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M1 8h13M9 3l5 5-5 5"/></svg>';
  const page = document.body.dataset.page || 'home';

  const NAV = [
    ['home', 'index.html', 'მთავარი', 'Home'],
    ['products', 'products.html', 'პროდუქცია', 'Products'],
    ['catalogue', 'catalogue.html', 'კატალოგი', 'Catalogue'],
    ['about', 'about.html', 'ჩვენ შესახებ', 'About'],
    ['contact', 'contact.html', 'კონტაქტი', 'Contacts'],
  ];

  const header = `
  <div class="topbar">
    <div class="wrap">
      <div class="tb-l">
        <a href="tel:+995598293386">+995 598 29 33 86</a>
        <a href="contact.html">${T('უფასო აზომვა თბილისში', 'Free measurement in Tbilisi')}</a>
      </div>
      <div class="lang" role="group" aria-label="Language">
        <button data-lang="ka" aria-pressed="${lang === 'ka'}">KA</button><i></i>
        <button data-lang="en" aria-pressed="${lang === 'en'}">EN</button>
      </div>
    </div>
  </div>
  <header class="hdr" id="hdr">
    <div class="wrap">
      <a class="brand" href="index.html" aria-label="Glass Studio">
        <img src="assets/img/logo-mark-138.webp" alt="" width="46" height="46">
        <span>GLASS STUDIO</span>
      </a>
      <nav class="nav" aria-label="Main">
        ${NAV.map(([k, h, ka, en]) => `<a href="${h}" class="${k === page ? 'active' : ''}">${T(ka, en)}</a>`).join('')}
        <a href="products.html" class="nav-buy glass ${page === 'products' ? 'active' : ''}">${T('შეძენა', 'Buy')}</a>
      </nav>
      <button class="burger" aria-label="Menu"><i></i><i></i></button>
    </div>
  </header>
  <div class="mmenu" aria-hidden="true">
    ${[...NAV, ['buy', 'products.html', 'შეძენა', 'Buy']].map(([k, h, ka, en], i) => `<a href="${h}"><span style="transition-delay:${i * 60 + 200}ms">${T(ka, en)}</span></a>`).join('')}
    <div class="mm-foot"><span>+995 598 29 33 86</span><span>info@glassstudio.ge</span></div>
  </div>
  <a class="buy-fab glass" href="products.html" data-magnetic aria-label="Buy">
    <span class="fab-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 4l3 2-2 14 7-3 7 3-2-14 3-2"/><path d="M9 4l3 3 3-3"/></svg></span>
    <span class="fab-dot"></span>
    ${T('შეძენა', 'Buy now')}
  </a>
  <div class="toast glass" role="status" aria-live="polite"></div>`;

  const footer = `
  <footer class="ftr">
    <div class="wrap">
      <div class="ftr-top">
        <div class="ftr-brand">
          <img src="assets/img/logo-lockup-420.webp" alt="Glass Studio" width="420" height="340" loading="lazy" decoding="async">
          <p>${T('მინის პროდუქციის დიზაინი და მონტაჟი. საშხაპეები, ტიხრები, სარკეები და მოაჯირები - თქვენს სივრცეზე მორგებული.', 'Design and installation of glass products. Showers, partitions, mirrors and railings - tailored to your space.')}</p>
        </div>
        <div><h5>${T('ნავიგაცია', 'Navigate')}</h5><ul>
          ${NAV.map(([k, h, ka, en]) => `<li><a href="${h}">${T(ka, en)}</a></li>`).join('')}
          <li><a href="products.html">${T('შეძენა', 'Buy')}</a></li></ul></div>
        <div><h5>${T('პროდუქცია', 'Products')}</h5><ul>
          <li><a href="products.html#shower">${T('მინის საშხაპე', 'Glass shower')}</a></li>
          <li><a href="products.html#partition">${T('ტიხარი', 'Partition')}</a></li>
          <li><a href="products.html#mirror">${T('სარკე', 'Mirror')}</a></li>
          <li><a href="products.html#railing">${T('მოაჯირები', 'Railings')}</a></li></ul></div>
        <div><h5>${T('კონტაქტი', 'Contact')}</h5><ul>
          <li><a href="tel:+995598293386">+995 598 29 33 86</a></li>
          <li><a href="mailto:info@glassstudio.ge">info@glassstudio.ge</a></li>
          <li>${T('თბილისი, საქართველო', 'Tbilisi, Georgia')}</li>
          <li class="muted">${T('ორშ–შაბ 10:00–19:00', 'Mon–Sat 10:00–19:00')}</li></ul></div>
      </div>
      <div class="ftr-word silver" aria-hidden="true" data-fit="679.66">GLASS STUDIO</div>
      <div class="ftr-bot">
        <span>© ${new Date().getFullYear()} Glass Studio. ${T('ყველა უფლება დაცულია.', 'All rights reserved.')}</span>
        <span><a href="#">Instagram</a> &nbsp;·&nbsp; <a href="#">Facebook</a> &nbsp;·&nbsp; <a href="#">${T('კონფიდენციალურობა', 'Privacy')}</a></span>
      </div>
    </div>
  </footer>`;

  const slot = document.getElementById('site-header');
  if (slot) slot.outerHTML = header;

  window.GS = { T, ARROW, page, get lang() { return root.dataset.lang; } };

  /* ---------- after DOM ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    const fslot = document.getElementById('site-footer');
    if (fslot) fslot.outerHTML = footer;

    /* fit giant wordmarks exactly to their container width */
    // until the display font is there its known width is used, so nothing below moves when it arrives
    const fontIn = () => [...(document.fonts || [])].some(f => /Bodoni Moda/.test(f.family) && f.style === "normal" && f.status === "loaded");
    const fitAll = () => document.querySelectorAll("[data-fit]").forEach(el => {
      const cs = getComputedStyle(el.parentElement);
      const avail = el.parentElement.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      el.style.fontSize = "100px"; el.style.width = "max-content";
      const w = !fontIn() && +el.dataset.fit || el.getBoundingClientRect().width;
      el.style.width = "";
      el.style.fontSize = (100 * avail / w * .99).toFixed(2) + "px";
    });
    fitAll();
    if (document.fonts) { document.fonts.ready.then(fitAll); document.fonts.addEventListener("loadingdone", fitAll); }
    let fitT; addEventListener("resize", () => { clearTimeout(fitT); fitT = setTimeout(fitAll, 80); });

    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

    /* language */
    const setLang = (l) => {
      root.dataset.lang = l; root.lang = l;
      try { localStorage.setItem('gs-lang', l); } catch (e) {}
      document.querySelectorAll('.lang button').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === l));
      document.querySelectorAll('[data-ph-ka]').forEach(el => { el.placeholder = el.dataset['ph' + (l === 'ka' ? 'Ka' : 'En')]; });
      document.dispatchEvent(new CustomEvent('gs:lang', { detail: l }));
    };
    document.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));
    setLang(root.dataset.lang);

    /* smooth scroll */
    // smooth scroll loads async from the CDN; the site works without it
    let lenis = null;
    const initLenis = () => {
      if (lenis || !window.Lenis || reduce) return;
      lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
      // frames are only requested while a scroll animation is running
      let ticking = false;
      const raf = (t) => { lenis.raf(t); ticking = lenis.animate.isRunning; if (ticking) requestAnimationFrame(raf); };
      const go = lenis.scrollTo.bind(lenis);
      lenis.scrollTo = (...args) => {
        go(...args);
        if (!ticking && lenis.animate.isRunning) { ticking = true; lenis.time = performance.now() - 16; requestAnimationFrame(raf); }
      };
    };
    if (window.Lenis) initLenis(); else document.getElementById("lenis-js")?.addEventListener("load", initLenis);
    GS.scrollTo = (target, opts = {}) => {
      // on the way down the header shrinks to 72px and everything below it moves up by as much
      const shrink = Math.max(0, (document.querySelector('.hdr')?.offsetHeight || 0) - 72);
      if (lenis) lenis.scrollTo(target, { duration: 1.4, ...opts, offset: (opts.offset ?? -90) - shrink });
      else {
        const el = typeof target === 'string' ? document.querySelector(target) : target;
        const y = typeof target === 'number' ? target : el.getBoundingClientRect().top + scrollY - 90;
        scrollTo({ top: y - shrink, behavior: reduce ? 'auto' : 'smooth' });
      }
    };
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (!a || a.getAttribute('href').length < 2) return;
      const el = document.querySelector(a.getAttribute('href'));
      if (el) { e.preventDefault(); GS.scrollTo(el); }
    });

    /* mobile menu */
    document.querySelector('.burger')?.addEventListener('click', () => {
      document.body.classList.toggle('menu-open');
      if (lenis) document.body.classList.contains('menu-open') ? lenis.stop() : lenis.start();
    });
    matchMedia('(min-width: 1101px)').addEventListener('change', (e) => {          // a tablet was turned: the wide header has no button to close the menu
      if (e.matches) { document.body.classList.remove('menu-open'); lenis?.start(); }
    });

    /* buy fab: on the products page it scrolls to the product grid */
    const fab = document.querySelector('.buy-fab');
    if (page === 'products') {
      fab.addEventListener('click', (e) => { e.preventDefault(); GS.scrollTo(document.getElementById('pgrid').getBoundingClientRect().top + scrollY - 96, { offset: 0 }); });
    }

    /* split headings into words */
    document.querySelectorAll('[data-split]').forEach(el => {
      let i = 0;
      const walk = (node) => {
        [...node.childNodes].forEach(n => {
          if (n.nodeType === 3) {
            const parts = n.textContent.split(/(\s+)/);
            const frag = document.createDocumentFragment();
            parts.forEach(p => {
              if (!p) return;
              if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
              const w = document.createElement('span'); w.className = 'w';
              const s = document.createElement('span'); s.textContent = p; s.style.setProperty('--wi', i++);
              w.appendChild(s); frag.appendChild(w);
            });
            n.replaceWith(frag);
          } else if (n.nodeType === 1 && n.tagName !== 'BR') {
            if (n.matches('.l-ka, .l-en')) i = 0;
            walk(n);
          }
        });
      };
      walk(el);
    });

    /* reveal on view */
    const io = new IntersectionObserver((ents) => {
      ents.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    document.querySelectorAll('[data-reveal]:not([data-reveal="clip"]), [data-split]').forEach(el => io.observe(el));
    // clip-path hides the element from IntersectionObserver, so watch a proxy box instead
    const clipIO = new IntersectionObserver((ents) => {
      ents.forEach(en => {
        if (!en.isIntersecting) return;
        en.target.querySelectorAll(':scope > [data-reveal="clip"]').forEach(c => c.classList.add('in'));
        clipIO.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -12% 0px' });
    new Set([...document.querySelectorAll('[data-reveal="clip"]')].map(el => el.parentElement)).forEach(h => clipIO.observe(h));

    /* photos that load only when they come near: section backgrounds, and lazy images in clipped boxes
       (clipped content is invisible to the browser's own lazy loading, so their parent is watched) */
    const nearIO = new IntersectionObserver((ents) => {
      ents.forEach(en => {
        if (!en.isIntersecting) return;
        nearIO.unobserve(en.target);
        [en.target, ...en.target.querySelectorAll(':scope > .lab-stage')].forEach(el => el.classList.add('near'));
        en.target.querySelectorAll(':scope > [data-reveal="clip"] img[loading="lazy"]').forEach(i => { i.loading = 'eager'; });
      });
    }, { rootMargin: '600px 0px' });
    new Set([...document.querySelectorAll('.bgimg'), ...[...document.querySelectorAll('[data-reveal="clip"]')].map(el => el.parentElement)]).forEach(h => nearIO.observe(h));

    /* endless glint animations rest while their box is off screen */
    const farIO = new IntersectionObserver((ents) => ents.forEach(en => en.target.classList.toggle('far', !en.isIntersecting)), { rootMargin: '100px 0px' });
    GS.restOffscreen = (els) => els.forEach(el => farIO.observe(el));
    GS.restOffscreen(document.querySelectorAll('.lab'));

    /* counters */
    const cio = new IntersectionObserver((ents) => {
      ents.forEach(en => {
        if (!en.isIntersecting) return;
        cio.unobserve(en.target);
        const el = en.target, end = +el.dataset.count, suf = el.dataset.suffix || '', t0 = performance.now(), dur = 1800;
        const step = (t) => {
          const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4);
          el.textContent = Math.round(end * e).toLocaleString('en-US').replace(/,/g, ' ') + suf;
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    }, { threshold: .5 });
    document.querySelectorAll('[data-count]').forEach(el => cio.observe(el));

    /* scroll-linked effects */
    const hdr = document.getElementById('hdr');
    const marquees = [...document.querySelectorAll('.marquee .track')];
    const pars = [...document.querySelectorAll('[data-py]')];
    const proc = document.querySelector('.process');
    const steps = proc ? [...proc.querySelectorAll('.step')] : [];
    let lastY = -1;
    const onScroll = () => {
      const y = scrollY, vh = innerHeight;
      if (y !== lastY) {
        hdr && hdr.classList.toggle('scrolled', y > 40);
        marquees.forEach(tr => {
          const r = tr.parentElement.getBoundingClientRect();
          if (r.bottom < -200 || r.top > vh + 200) return;
          const half = tr.scrollWidth / 2;
          const dir = tr.dataset.dir === 'r' ? 1 : -1;
          let x = ((vh - r.top) * 0.55) % half;
          tr.style.setProperty('--mx', (dir < 0 ? -x : x - half) + 'px');
        });
        pars.forEach(el => {
          const r = el.getBoundingClientRect();
          if (r.bottom < -100 || r.top > vh + 100) return;
          const c = (r.top + r.height / 2 - vh / 2) / vh;
          el.style.setProperty('--py', (c * -(+el.dataset.py || 60)).toFixed(1) + 'px');
        });
        if (proc) {
          const r = proc.getBoundingClientRect();
          const p = Math.max(0, Math.min(1, (vh * .8 - r.top) / (vh * .55)));
          proc.style.setProperty('--p', p.toFixed(3));
          steps.forEach((s, i) => s.classList.toggle('lit', p >= i / steps.length + .02));
        }
        lastY = y;
      }
    };
    if (!reduce) { requestAnimationFrame(onScroll); addEventListener('scroll', onScroll, { passive: true }); }
    else { addEventListener('scroll', () => hdr && hdr.classList.toggle('scrolled', scrollY > 40)); }

    /* tilt + glare on glass cards */
    document.addEventListener('pointermove', (e) => {
      const el = e.target.closest('[data-tilt]');
      if (!el || !fine) return;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.style.setProperty('--ry', ((x - .5) * 8).toFixed(2) + 'deg');
      el.style.setProperty('--rx', ((.5 - y) * 8).toFixed(2) + 'deg');
      el.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
      el.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
    });
    document.addEventListener('pointerout', (e) => {
      const el = e.target.closest('[data-tilt]');
      if (el && !el.contains(e.relatedTarget)) { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); }
    });

    /* magnetic */
    document.querySelectorAll('[data-magnetic]').forEach(el => {
      if (!fine) return;
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .18}px, ${(e.clientY - r.top - r.height / 2) * .25}px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });

    /* draggable horizontal rails */
    document.querySelectorAll('.rail').forEach(rail => {
      let down = false, sx = 0, sl = 0, moved = false;
      rail.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; down = true; moved = false; sx = e.clientX; sl = rail.scrollLeft; });
      addEventListener('pointermove', (e) => { if (!down) return; const dx = e.clientX - sx; if (Math.abs(dx) > 4) { moved = true; rail.classList.add('drag'); } rail.scrollLeft = sl - dx; });
      addEventListener('pointerup', () => { down = false; rail.classList.remove('drag'); });
      rail.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
      rail.addEventListener('wheel', (e) => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) e.stopPropagation(); }, { passive: true });
      rail.setAttribute('data-lenis-prevent-horizontal', '');
    });

    /* toast + demo forms (no backend yet) */
    const toast = document.querySelector('.toast');
    let tt;
    GS.toast = (html) => { toast.innerHTML = html; toast.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('show'), 4200); };
    document.querySelectorAll('form[data-demo]').forEach(f => f.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!f.reportValidity()) return;
      GS.toast(T('მადლობა! ჩვენი მენეჯერი დაგიკავშირდებათ 1 სამუშაო საათში.', 'Thank you! Our manager will contact you within one business hour.'));
      f.reset();
    }));

    requestAnimationFrame(() => document.body.classList.add("ready"));
    setTimeout(() => document.body.classList.add("ready"), 250);
  });
})();
