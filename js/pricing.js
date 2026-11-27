/* GLASS STUDIO — product + pricing engine (GEL, VAT included).
   All prices here are placeholders to tune with the real price list. */
(function () {
  const GLASS = {
    clear:   { ka: 'გამჭვირვალე', en: 'Clear', add: 0, fill: 'rgba(168,223,226,.16)', sw: 'linear-gradient(135deg,#cfeff0,#7fb9bd)' },
    extra:   { ka: 'ექსტრა-ნათელი', en: 'Extra-clear', add: 70, fill: 'rgba(235,248,250,.08)', sw: 'linear-gradient(135deg,#ffffff,#dfe9ea)' },
    frosted: { ka: 'მქრქალი', en: 'Frosted', add: 60, fill: 'url(#gFrost)', sw: 'linear-gradient(135deg,#eceff1,#b8bfc3)' },
    fluted:  { ka: 'რიფლიანი', en: 'Fluted', add: 140, fill: 'url(#gFlute)', sw: 'repeating-linear-gradient(90deg,#dfe7e8 0 3px,#9fb0b3 3px 6px)' },
    grey:    { ka: 'ნაცრისფერი', en: 'Grey tint', add: 90, fill: 'rgba(40,45,51,.66)', sw: 'linear-gradient(135deg,#6b7075,#2c2f33)' },
    bronze:  { ka: 'ბრინჯაო', en: 'Bronze tint', add: 90, fill: 'rgba(112,72,40,.58)', sw: 'linear-gradient(135deg,#b08560,#5b3d26)' },
  };
  const RAIL_GLASS = { clear: GLASS.clear, extra: GLASS.extra, frosted: GLASS.frosted, grey: GLASS.grey, bronze: GLASS.bronze };
  const MIRROR = {
    silver:  { ka: 'ვერცხლისფერი', en: 'Silver', add: 0, fill: 'url(#mSilver)', sw: 'linear-gradient(135deg,#eef1f3,#8d969c)' },
    grey:    { ka: 'გრაფიტი', en: 'Graphite', add: 55, fill: 'url(#mGrey)', sw: 'linear-gradient(135deg,#7b8186,#2f3337)' },
    bronze:  { ka: 'ბრინჯაო', en: 'Bronze', add: 55, fill: 'url(#mBronze)', sw: 'linear-gradient(135deg,#c09a72,#5a3f2b)' },
    antique: { ka: 'ანტიკური', en: 'Antique', add: 120, fill: 'url(#mAntique)', sw: 'radial-gradient(circle at 30% 30%,#d8cfbf,#7d7466)' },
  };
  const FIN_SHOWER = {
    chrome: { ka: 'ქრომი', en: 'Chrome', m: 1, c: '#d3d6da', sw: 'linear-gradient(135deg,#fafafa,#9a9ea3)' },
    black:  { ka: 'შავი მქრქალი', en: 'Matte black', m: 1.15, c: '#141416', sw: 'linear-gradient(135deg,#3a3a3d,#0b0b0c)' },
    gold:   { ka: 'ოქროსფერი', en: 'Brushed gold', m: 1.35, c: '#c9a46c', sw: 'linear-gradient(135deg,#ecd3a3,#a37d45)' },
    gun:    { ka: 'გრაფიტი', en: 'Gunmetal', m: 1.25, c: '#5c5f64', sw: 'linear-gradient(135deg,#8d9095,#3d3f43)' },
  };
  const FIN_PROFILE = {
    alu:    { ka: 'ალუმინი', en: 'Aluminium', m: 1, c: '#b9bcc0', sw: 'linear-gradient(135deg,#eceef0,#8f9398)' },
    black:  { ka: 'შავი', en: 'Black', m: 1.1, c: '#141416', sw: 'linear-gradient(135deg,#3a3a3d,#0b0b0c)' },
    bronze: { ka: 'ბრინჯაო', en: 'Bronze', m: 1.3, c: '#8a6a4a', sw: 'linear-gradient(135deg,#b48f68,#5e4630)' },
  };
  const FIN_RAIL = {
    steel: { ka: 'უჟანგავი ფოლადი', en: 'Stainless', m: 1, c: '#c4c7cb', sw: 'linear-gradient(135deg,#f4f5f6,#8f9398)' },
    black: { ka: 'შავი', en: 'Black', m: 1.12, c: '#141416', sw: 'linear-gradient(135deg,#3a3a3d,#0b0b0c)' },
    gold:  { ka: 'ოქროსფერი', en: 'Gold', m: 1.35, c: '#c9a46c', sw: 'linear-gradient(135deg,#ecd3a3,#a37d45)' },
  };

  const m2 = (w, h) => (w * h) / 10000;
  const L = (ka, en, v) => ({ ka, en, v });

  const P = {
    shower: {
      ka: 'მინის საშხაპე', en: 'Glass Shower', img: 'r-shower.jpg', lead: '7–10',
      dims: [
        { k: 'w', ka: 'სიგანე', en: 'Width', min: 60, max: 200, def: 90 },
        { k: 'h', ka: 'სიმაღლე', en: 'Height', min: 180, max: 230, def: 200 },
        { k: 'd', ka: 'სიღრმე', en: 'Depth', min: 60, max: 150, def: 90, when: s => s.cfg === 'corner' },
      ],
      opts: [
        { k: 'cfg', ka: 'კონფიგურაცია', en: 'Configuration', type: 'seg', def: 'door', src: {
          walkin:  { ka: 'Walk-in პანელი', en: 'Walk-in panel', hw: 260 },
          door:    { ka: 'ანჯამიანი კარი', en: 'Hinged door', hw: 420 },
          sliding: { ka: 'მოსრიალე კარი', en: 'Sliding door', hw: 690 },
          corner:  { ka: 'კუთხის კაბინა', en: 'Corner enclosure', hw: 780 } } },
        { k: 'th', ka: 'მინის სისქე', en: 'Glass thickness', type: 'seg', def: '8', src: {
          '8':  { ka: '8 მმ', en: '8 mm', p: 250 },
          '10': { ka: '10 მმ', en: '10 mm', p: 300 } } },
        { k: 'glass', ka: 'მინის ტიპი', en: 'Glass type', type: 'swatch', def: 'clear', src: GLASS },
        { k: 'fin', ka: 'ფურნიტურა', en: 'Hardware finish', type: 'swatch', def: 'black', src: FIN_SHOWER },
      ],
      extras: [
        { k: 'coat', ka: 'Easy-clean დაფარვა', en: 'Easy-clean coating', note: '+₾ 35 / m²', def: false },
        { k: 'inst', ka: 'მონტაჟი', en: 'Installation', def: true },
      ],
      quote(s) {
        const area = s.cfg === 'corner' ? m2(s.w + s.d, s.h) : s.cfg === 'sliding' ? m2(s.w, s.h) * 1.08 : m2(s.w, s.h);
        const A = Math.max(area, 1);
        const th = this.opts[1].src[s.th], g = GLASS[s.glass], c = this.opts[0].src[s.cfg], f = FIN_SHOWER[s.fin];
        const lines = [
          L(`მინა ${th.ka}, ${g.ka.toLowerCase()} · ${area.toFixed(2)} მ²`, `Glass ${th.en}, ${g.en.toLowerCase()} · ${area.toFixed(2)} m²`, A * (th.p + g.add)),
          L(`ფურნიტურა: ${c.ka} · ${f.ka}`, `Hardware: ${c.en} · ${f.en}`, c.hw * f.m),
        ];
        if (s.coat) lines.push(L('Easy-clean დაფარვა', 'Easy-clean coating', A * 35));
        if (s.inst) lines.push(L('მიტანა და მონტაჟი', 'Delivery & installation', 220 + (s.cfg === 'corner' ? 80 : 0)));
        return { area, lines };
      },
    },

    partition: {
      ka: 'ტიხარი', en: 'Partition', img: 'r-partition.jpg', lead: '10–14',
      dims: [
        { k: 'w', ka: 'სიგანე', en: 'Width', min: 100, max: 1200, def: 360 },
        { k: 'h', ka: 'სიმაღლე', en: 'Height', min: 220, max: 320, def: 270 },
      ],
      opts: [
        { k: 'sys', ka: 'სისტემა', en: 'System', type: 'seg', def: 'slim', src: {
          frameless: { ka: 'უჩარჩო', en: 'Frameless', pm: 110 },
          slim:      { ka: 'თხელი პროფილი', en: 'Slim profile', pm: 170 },
          loft:      { ka: 'ლოფტი (ბადე)', en: 'Loft grid', pm: 170, grid: 150 } } },
        { k: 'door', ka: 'კარი', en: 'Door', type: 'seg', def: 'swing', src: {
          none:    { ka: 'კარის გარეშე', en: 'No door', p: 0 },
          swing:   { ka: 'ანჯამიანი', en: 'Swing door', p: 950 },
          sliding: { ka: 'მოსრიალე', en: 'Sliding door', p: 1350 },
          double:  { ka: 'ორფრთიანი', en: 'Double door', p: 1700 } } },
        { k: 'th', ka: 'მინის სისქე', en: 'Glass thickness', type: 'seg', def: '10', src: {
          '10': { ka: '10 მმ', en: '10 mm', p: 290 },
          '12': { ka: '12 მმ', en: '12 mm', p: 350 } } },
        { k: 'glass', ka: 'მინის ტიპი', en: 'Glass type', type: 'swatch', def: 'clear', src: GLASS },
        { k: 'fin', ka: 'პროფილის ფერი', en: 'Profile finish', type: 'swatch', def: 'black', src: FIN_PROFILE },
      ],
      extras: [
        { k: 'seal', ka: 'აკუსტიკური შემამჭიდროებელი', en: 'Acoustic seals', note: '+₾ 25 / m', def: false },
        { k: 'inst', ka: 'მონტაჟი', en: 'Installation', def: true },
      ],
      quote(s) {
        const area = m2(s.w, s.h);
        const sys = this.opts[0].src[s.sys], d = this.opts[1].src[s.door], th = this.opts[2].src[s.th], g = GLASS[s.glass], f = FIN_PROFILE[s.fin];
        const lines = [
          L(`მინა ${th.ka}, ${g.ka.toLowerCase()} · ${area.toFixed(2)} მ²`, `Glass ${th.en}, ${g.en.toLowerCase()} · ${area.toFixed(2)} m²`, area * (th.p + g.add)),
          L(`სისტემა: ${sys.ka} · ${f.ka}`, `System: ${sys.en} · ${f.en}`, (s.w / 100) * sys.pm * f.m + (sys.grid ? area * sys.grid * f.m : 0)),
        ];
        if (d.p) lines.push(L(`კარი: ${d.ka}`, `Door: ${d.en}`, d.p * f.m));
        if (s.seal) lines.push(L('აკუსტიკური შემამჭიდროებელი', 'Acoustic seals', (s.w / 100) * 25 * 2));
        if (s.inst) lines.push(L('მიტანა და მონტაჟი', 'Delivery & installation', Math.max(250, area * 45)));
        return { area, lines };
      },
    },

    mirror: {
      ka: 'სარკე', en: 'Mirror', img: 'r-mirror.jpg', lead: '5–7',
      dims: [
        { k: 'w', ka: 'სიგანე', en: 'Width', min: 30, max: 240, def: 90 },
        { k: 'h', ka: 'სიმაღლე', en: 'Height', min: 30, max: 200, def: 70 },
      ],
      opts: [
        { k: 'shape', ka: 'ფორმა', en: 'Shape', type: 'seg', def: 'rect', src: {
          rect:    { ka: 'მართკუთხა', en: 'Rectangle', p: 0 },
          rounded: { ka: 'მომრგვალებული', en: 'Rounded', p: 45 },
          oval:    { ka: 'ოვალური', en: 'Oval / round', p: 80 },
          arch:    { ka: 'თაღოვანი', en: 'Arch', p: 110 } } },
        { k: 'tint', ka: 'სარკის ტიპი', en: 'Mirror tone', type: 'swatch', def: 'silver', src: MIRROR },
        { k: 'th', ka: 'სისქე', en: 'Thickness', type: 'seg', def: '5', src: {
          '4': { ka: '4 მმ', en: '4 mm', p: 95 },
          '5': { ka: '5 მმ', en: '5 mm', p: 120 },
          '6': { ka: '6 მმ', en: '6 mm', p: 150 } } },
        { k: 'frame', ka: 'ჩარჩო', en: 'Frame', type: 'seg', def: 'none', src: {
          none:  { ka: 'ჩარჩოს გარეშე', en: 'Frameless', p: 0 },
          black: { ka: 'შავი მეტალი', en: 'Black metal', p: 75, c: '#141416' },
          gold:  { ka: 'ოქროსფერი', en: 'Brushed gold', p: 110, c: '#c9a46c' } } },
      ],
      extras: [
        { k: 'led', ka: 'LED განათება', en: 'LED backlight', note: '+₾ 60 / m', def: true },
        { k: 'fog', ka: 'ანტი-ორთქლი (გათბობა)', en: 'Anti-fog heater', note: '+₾ 130', def: false },
        { k: 'inst', ka: 'მონტაჟი', en: 'Installation', def: true },
      ],
      quote(s) {
        const area = s.shape === 'oval' ? Math.PI * s.w * s.h / 4 / 10000 : m2(s.w, s.h);
        const per = s.shape === 'oval' ? Math.PI * (s.w + s.h) / 2 / 100 : 2 * (s.w + s.h) / 100;
        const A = Math.max(area, .25);
        const sh = this.opts[0].src[s.shape], t = MIRROR[s.tint], th = this.opts[2].src[s.th], fr = this.opts[3].src[s.frame];
        const lines = [
          L(`სარკე ${th.ka}, ${t.ka.toLowerCase()} · ${area.toFixed(2)} მ²`, `Mirror ${th.en}, ${t.en.toLowerCase()} · ${area.toFixed(2)} m²`, A * (th.p + t.add)),
          L(`კიდის დამუშავება · ${sh.ka}`, `Edge polishing · ${sh.en}`, per * 14 + sh.p),
        ];
        if (fr.p) lines.push(L(`ჩარჩო: ${fr.ka}`, `Frame: ${fr.en}`, per * fr.p));
        if (s.led) lines.push(L('LED განათება + დრაივერი', 'LED backlight + driver', per * 60 + 85));
        if (s.fog) lines.push(L('ანტი-ორთქლი', 'Anti-fog heater', 130));
        if (s.inst) lines.push(L('მიტანა და მონტაჟი', 'Delivery & installation', 60));
        return { area, lines };
      },
    },

    railing: {
      ka: 'მოაჯირები', en: 'Railings', img: 'r-railing.jpg', lead: '10–14',
      dims: [
        { k: 'w', ka: 'სიგრძე', en: 'Length', min: 100, max: 3000, def: 400 },
        { k: 'h', ka: 'სიმაღლე', en: 'Height', min: 90, max: 120, def: 105 },
      ],
      opts: [
        { k: 'place', ka: 'განთავსება', en: 'Placement', type: 'seg', def: 'stair', src: {
          stair:   { ka: 'კიბე', en: 'Staircase', m: 1.1 },
          balcony: { ka: 'აივანი / ტერასა', en: 'Balcony / terrace', m: 1 } } },
        { k: 'mount', ka: 'სამაგრი', en: 'Mounting', type: 'seg', def: 'standoff', src: {
          standoff: { ka: 'წერტილოვანი', en: 'Point fixing', pm: 170 },
          channel:  { ka: 'ალუმინის არხი', en: 'Base channel', pm: 260 },
          spigot:   { ka: 'სპიგოტები', en: 'Spigots', pm: 140 } } },
        { k: 'th', ka: 'ლამინირებული მინა', en: 'Laminated glass', type: 'seg', def: '1010', src: {
          '88':   { ka: '8.8.2 (17.5 მმ)', en: '8.8.2 (17.5 mm)', p: 480 },
          '1010': { ka: '10.10.2 (21.5 მმ)', en: '10.10.2 (21.5 mm)', p: 640 },
          '1212': { ka: '12.12.2 (25.5 მმ)', en: '12.12.2 (25.5 mm)', p: 790 } } },
        { k: 'glass', ka: 'მინის ტიპი', en: 'Glass type', type: 'swatch', def: 'clear', src: RAIL_GLASS },
        { k: 'rail', ka: 'სახელური', en: 'Handrail', type: 'seg', def: 'round', src: {
          none:  { ka: 'გარეშე', en: 'None', pm: 0 },
          cap:   { ka: 'ზედა პროფილი', en: 'Top cap', pm: 110 },
          round: { ka: 'მრგვალი სახელური', en: 'Round handrail', pm: 150 } } },
        { k: 'fin', ka: 'მეტალის ფერი', en: 'Metal finish', type: 'swatch', def: 'black', src: FIN_RAIL },
      ],
      extras: [
        { k: 'inst', ka: 'მონტაჟი', en: 'Installation', def: true },
      ],
      quote(s) {
        const area = m2(s.w, s.h), len = s.w / 100;
        const pl = this.opts[0].src[s.place], mo = this.opts[1].src[s.mount], th = this.opts[2].src[s.th], g = GLASS[s.glass], r = this.opts[4].src[s.rail], f = FIN_RAIL[s.fin];
        const lines = [
          L(`მინა ${th.ka}, ${g.ka.toLowerCase()} · ${area.toFixed(2)} მ²`, `Glass ${th.en}, ${g.en.toLowerCase()} · ${area.toFixed(2)} m²`, Math.max(area, .8) * (th.p + g.add) * pl.m),
          L(`სამაგრი: ${mo.ka} · ${len.toFixed(1)} მ`, `Mounting: ${mo.en} · ${len.toFixed(1)} m`, len * mo.pm * f.m),
        ];
        if (r.pm) lines.push(L(`სახელური: ${r.ka} · ${f.ka}`, `Handrail: ${r.en} · ${f.en}`, len * r.pm * f.m * pl.m));
        if (s.inst) lines.push(L('მიტანა და მონტაჟი', 'Delivery & installation', Math.max(180, len * 65)));
        return { area, lines };
      },
    },
  };

  const DISCOUNT = 0.05; // online order discount

  function defaults(pk) {
    const p = P[pk], s = { p: pk };
    p.dims.forEach(d => s[d.k] = d.def);
    p.opts.forEach(o => s[o.k] = o.def);
    p.extras.forEach(e => s[e.k] = e.def);
    return s;
  }
  function quote(s) {
    const p = P[s.p];
    const q = p.quote(s);
    const sub = q.lines.reduce((a, l) => a + l.v, 0);
    const disc = Math.round(sub * DISCOUNT);
    const total = Math.round((sub - disc) / 10) * 10;
    return { ...q, sub, disc, total, monthly: Math.ceil(total / 12) };
  }
  // cheapest configuration at minimum size (installation included) — used for "from" prices
  // railings are quoted per running metre (10 m reference run)
  function fromPrice(pk, preset = {}) {
    const p = P[pk], s = { ...defaults(pk), ...preset };
    p.dims.forEach(d => s[d.k] = d.min);
    if (pk === 'railing') { s.w = 1000; s.h = 100; }
    let best = Infinity;
    const keys = p.opts.filter(o => !(o.k in preset)).map(o => o.k);
    const walk = (i, st) => {
      if (i === keys.length) { best = Math.min(best, quote(st).total); return; }
      const o = p.opts.find(x => x.k === keys[i]);
      Object.keys(o.src).forEach(v => walk(i + 1, { ...st, [o.k]: v }));
    };
    p.extras.forEach(e => { if (e.k !== 'inst' && !(e.k in preset)) s[e.k] = false; });
    walk(0, s);
    return pk === 'railing' ? Math.round(best / 10 / 10) * 10 : best;
  }
  const money = (n) => '₾ ' + Math.round(n).toLocaleString('en-US').replace(/,/g, ' ');

  window.GSP = { P, GLASS, MIRROR, defaults, quote, fromPrice, money, DISCOUNT };
})();
