/* GLASS STUDIO — products, types, names and size limits. Plain data: shared by the Products page, the
   builder and its 3D modules. Glass prices live in prices.js, the rest in builder.js. */

/* [Georgian, English] */
export const PRODUCT_NAMES = { shower: ['მინის საშხაპე', 'Glass shower'], partition: ['ტიხარი', 'Partition'], mirror: ['სარკე', 'Mirror'], railing: ['მოაჯირი', 'Railing'] };
/* the order here is the order on the Products page */
export const TYPE_NAMES = {
  shower: { hinged: ['ანჯამიანი', 'Hinged'], walkin: ['Walk-in პანელი', 'Walk-in panel'], sliding: ['გასაწევი', 'Sliding'], pivot: ['პივოტური', 'Pivot'], ushape: ['U-ფორმის', 'U-shaped'], niche: ['ნიშაში განთავსებული', 'In-niche'], pentagon: ['ხუთკუთხა', 'Pentagonal'], bathscreen: ['აბაზანის ტიხარი', 'Bath screen'] },
  partition: { frameless: ['უჩარჩო', 'Frameless'], slim: ['თხელი პროფილი', 'Slim profile'], loft: ['ლოფტი', 'Loft grid'] },
  mirror: { rect: ['მართკუთხა', 'Rectangle'], rounded: ['მომრგვალებული', 'Rounded'], oval: ['ოვალური', 'Oval'], arch: ['თაღოვანი', 'Arch'] },
  railing: { standoff: ['წერტილოვანი სამაგრი', 'Point fixing'], channel: ['ალუმინის არხი', 'Base channel'], spigot: ['სპიგოტები', 'Spigots'] },
};
export const TYPES = Object.fromEntries(Object.entries(TYPE_NAMES).map(([p, t]) => [p, Object.keys(t)]));

/* sizes in cm: [smallest, largest, to start with]. w = width (length of a railing), h = height,
   l = length of the side pane, only for cabins that have one */
const SIDE = [60, 150, 90];
const SIZES = {
  shower: {
    hinged:     { l: SIDE, h: [180, 230, 200], w: [70, 120, 90] },
    walkin:     { w: [60, 200, 100], h: [180, 230, 200] },
    sliding:    { l: SIDE, h: [180, 230, 200], w: [100, 200, 140] },
    pivot:      { l: SIDE, h: [180, 230, 200], w: [80, 140, 100] },
    ushape:     { l: SIDE, h: [180, 230, 200], w: [80, 160, 110] },
    niche:      { w: [80, 180, 120], h: [180, 230, 200] },
    pentagon:   { w: [80, 110, 90], h: [180, 230, 200] },
    bathscreen: { w: [50, 100, 80], h: [130, 160, 140] },
  },
  mirror: {
    rect: { w: [40, 200, 90], h: [40, 200, 70] }, rounded: { w: [40, 200, 90], h: [40, 200, 70] },
    oval: { w: [40, 160, 70], h: [40, 200, 90] }, arch: { w: [40, 160, 70], h: [60, 200, 110] },
  },
};
export function sizeRange(product, type, placement) {
  if (product === 'partition') return { w: [100, 600, 300], h: [220, 320, 270] };
  if (product === 'railing') return placement === 'balcony' ? { w: [100, 1200, 400], h: [90, 120, 105] } : { w: [150, 600, 350], h: [90, 120, 100] };
  return SIZES[product][type];
}

/* laminated railing glass: name of the build-up → thickness in metres */
export const RAIL_T = { '88': 0.0175, '1010': 0.0215, '1212': 0.0255 };
