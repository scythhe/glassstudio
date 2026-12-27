/* GLASS STUDIO — the real glass price list, GEL per m², VAT incl. One place for the builder, Catalogue and Home.
   base = clear glass by thickness (mm), color = added for any other colour.
   The thicknesses listed here are also the ones the builder offers for that glass type + surface. */
export const GLASS_PRICE = {
  tempered: {
    smooth: { base: { 6: 175, 8: 230, 10: 250, 12: 430 }, color: { 6: 25, 8: 30, 10: 35, 12: 45 } },
    fluted: { base: { 8: 485, 10: 520 }, color: { 8: 15, 10: 15 } },
  },
  laminated: {
    smooth: { base: { 8: 450, 10: 525, 12: 555 }, color: { 8: 65, 10: 65, 12: 65 } },
    fluted: { base: { 8: 585, 10: 615 }, color: { 8: 90, 10: 90 } },
  },
};

/* glass samples on Catalogue and Home: [glass type, surface, coloured]. Samples missing here have no price in the list yet. */
const SAMPLES = {
  clear: ['tempered', 'smooth', false], frosted: ['tempered', 'smooth', true], grey: ['tempered', 'smooth', true], bronze: ['tempered', 'smooth', true],
  fluted: ['tempered', 'fluted', false], laminated: ['laminated', 'smooth', false],
};
/* lowest price per m² of a sample as [Georgian, English] */
export function samplePrice(k) {
  if (!SAMPLES[k]) return ['ფასი მოთხოვნით', 'Price on request'];
  const [glass, surface, coloured] = SAMPLES[k], { base, color } = GLASS_PRICE[glass][surface];
  const from = Math.min(...Object.keys(base).map(mm => base[mm] + (coloured ? color[mm] : 0)));
  return [`₾ ${from}-დან / მ²`, `from ₾ ${from} / m²`];
}
