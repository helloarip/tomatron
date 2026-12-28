// Ground line under the pet (Figma node 1206:18028): full LCD width, #546942,
// 2px tall segments. Static - drawn once as an inline SVG background, it never
// moves in any state.

const WIDTH = 394; // LCD content box
const TOP = 278; // row 1, in the LCD content box
const ROW_2 = 12; // pebble row, 12px below row 1

// [x, width] in the LCD content box. Figma places the group at x 0.5: row 1 is
// rounded down to whole pixels; the pebbles (x .5 inside the group) land on
// whole pixels at +1.
const ROW_1_DASHES: [number, number][] = [
  [0, 4], [10, 4], [20, 4], [30, 4], [40, 4], [50, 4], [60, 2], [68, 4], [78, 12], [96, 4], [106, 4], [116, 28],
  [150, 4], [160, 4], [170, 4], [180, 4], [190, 4], [200, 4], [210, 4], [220, 4], [230, 4], [240, 20], [266, 4],
  [276, 2], [284, 4], [294, 4], [304, 4], [314, 9], [329, 4], [339, 4], [349, 4], [359, 4], [369, 4], [379, 4], [389, 4],
];
const ROW_2_PEBBLES: [number, number][] = [
  [71, 4], [87, 4], [127, 4], [135, 4], [199, 4], [279, 12], [307, 4], [317, 28],
];

const rects = [
  ...ROW_1_DASHES.map(([x, w]) => `<rect x="${x}" y="0" width="${w}" height="2"/>`),
  ...ROW_2_PEBBLES.map(([x, w]) => `<rect x="${x}" y="${ROW_2}" width="${w}" height="2"/>`),
].join('');
const GROUND_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="14" viewBox="0 0 ${WIDTH} 14" shape-rendering="crispEdges" fill="#546942">${rects}</svg>`;
const GROUND_URL = `url("data:image/svg+xml,${encodeURIComponent(GROUND_SVG)}")`;

export default function Ground() {
  return (
    <div
      className="absolute left-0 h-[14px]"
      style={{ top: TOP, width: WIDTH, backgroundImage: GROUND_URL, backgroundRepeat: 'no-repeat', backgroundSize: `${WIDTH}px 14px` }}
      data-ground
    />
  );
}
