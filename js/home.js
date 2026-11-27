/* Home: hero glass pane + interactive glass lab */
document.addEventListener('DOMContentLoaded', () => {
  const T = GS.T;

  /* hero: a sheet of glass glides over the wordmark, following the pointer */
  const wrap = document.querySelector('.hero-wordwrap');
  const pane = document.querySelector('.hero-pane');
  if (wrap && pane) {
    let target = null, x = wrap.clientWidth * .5, t0 = performance.now();
    const word = wrap.querySelector('.hero-word');
    const fit = () => { pane.style.height = word.offsetHeight * 1.12 + 'px'; pane.style.top = -word.offsetHeight * .06 + 'px'; };
    fit(); new ResizeObserver(fit).observe(word);
    document.querySelector('.hero').addEventListener('pointermove', (e) => { target = e.clientX - wrap.getBoundingClientRect().left - pane.offsetWidth / 2; t0 = performance.now(); });
    const loop = (t) => {
      const w = wrap.clientWidth;
      // idle drift when the pointer is away
      const idle = target === null || t - t0 > 2500;
      const goal = idle ? (w * .5 + Math.sin(t / 2200) * w * .32 - pane.offsetWidth / 2) : target;
      x += (goal - x) * (idle ? .02 : .09);
      pane.style.setProperty('--px', x.toFixed(1) + 'px');
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /* glass lab */
  const INFO = {
    clear: ['გამჭვირვალე წრთობილი მინა', 'Clear tempered glass', 'კლასიკური არჩევანი საშხაპეებისა და ტიხრებისთვის. 8–12 მმ.', 'The classic choice for showers and partitions. 8–12 mm.', 0],
    extra: ['ექსტრა-ნათელი (Optiwhite)', 'Extra-clear (low-iron)', 'მწვანე ელფერის გარეშე — მაქსიმალური სისუფთავე და ბრწყინვალება.', 'No green edge tint — maximum purity and brilliance.', 70],
    frosted: ['მქრქალი (სატინი)', 'Frosted (satin)', 'სრული კონფიდენციალურობა რბილი, დიფუზიური სინათლით.', 'Full privacy with soft, diffused light.', 60],
    fluted: ['რიფლიანი მინა', 'Fluted glass', 'ვერტიკალური ფაქტურა — დეკორატიული და ნაწილობრივ დამფარავი.', 'Vertical reeded texture — decorative with partial privacy.', 140],
    grey: ['ნაცრისფერი ტონირებული', 'Grey tinted', 'თანამედროვე, მუქი ელფერი — შავ ფურნიტურასთან იდეალური.', 'Modern smoky tone — perfect with matte black hardware.', 90],
    bronze: ['ბრინჯაოს ტონირებული', 'Bronze tinted', 'თბილი ელფერი, რომელიც ერწყმის ქვას და ხეს.', 'A warm tone that pairs with stone and wood.', 90],
  };
  const labPane = document.getElementById('labPane');
  const info = document.getElementById('labInfo');
  const tag = document.getElementById('labTag');
  const sw = document.querySelectorAll('#swatches .sw');
  const show = (t) => {
    const [ka, en, dka, den, add] = INFO[t];
    labPane.dataset.type = t;
    tag.innerHTML = T(ka, en);
    info.innerHTML = `<h4>${T(ka, en)}</h4><p>${T(dka, den)}</p><p style="margin-top:10px">${add ? T(`დამატებით <b>+₾ ${add} / მ²</b>`, `Surcharge <b>+₾ ${add} / m²</b>`) : T('<b>შედის საბაზისო ფასში</b>', '<b>Included in base price</b>')}</p>`;
    sw.forEach(b => b.setAttribute('aria-pressed', b.dataset.t === t));
  };
  sw.forEach(b => b.addEventListener('click', () => show(b.dataset.t)));
  if (labPane) show('clear');

  const stage = document.getElementById('labStage');
  if (stage && labPane) {
    let drag = false, ox = 0;
    labPane.addEventListener('pointerdown', (e) => { drag = true; ox = e.clientX - labPane.offsetLeft; labPane.setPointerCapture(e.pointerId); });
    labPane.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const max = stage.clientWidth - labPane.offsetWidth;
      labPane.style.left = Math.max(0, Math.min(max, e.clientX - ox)) + 'px';
    });
    labPane.addEventListener('pointerup', () => { drag = false; });
    // keyboard support
    labPane.tabIndex = 0;
    labPane.setAttribute('role', 'slider');
    labPane.setAttribute('aria-label', 'Glass sample position');
    labPane.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const max = stage.clientWidth - labPane.offsetWidth;
      labPane.style.left = Math.max(0, Math.min(max, labPane.offsetLeft + (e.key === 'ArrowLeft' ? -24 : 24))) + 'px';
      e.preventDefault();
    });
  }
});
