import { useEffect, useRef } from "react";

// Ground line under the pixel pet (Figma node 1206:18028): full LCD width, #546942,
// 2px tall segments. While the pet walks it scrolls to the left, in step with the
// walk animation, and paw prints fade away behind the pet; otherwise it stands still
// where it stopped. (The "dots" style draws the same thing in DotPet.)

const WIDTH = 394; // LCD content box
const TOP = 278; // row 1, in the LCD content box
const PERIOD = 400; // the pattern repeats after this, with the usual gap at the seam
const ROW_2 = 12; // pebble row, 12px below row 1

// [x, width] in the LCD content box. Figma places the group at x 0.5: row 1 is
// rounded down to whole pixels; the pebbles (x .5 inside the group) land on
// whole pixels at +1.
export const ROW_1_DASHES: [number, number][] = [
  [0, 4], [10, 4], [20, 4], [30, 4], [40, 4], [50, 4], [60, 2], [68, 4], [78, 12], [96, 4], [106, 4], [116, 28],
  [150, 4], [160, 4], [170, 4], [180, 4], [190, 4], [200, 4], [210, 4], [220, 4], [230, 4], [240, 20], [266, 4],
  [276, 2], [284, 4], [294, 4], [304, 4], [314, 9], [329, 4], [339, 4], [349, 4], [359, 4], [369, 4], [379, 4], [389, 4],
];
export const ROW_2_PEBBLES: [number, number][] = [
  [71, 4], [87, 4], [127, 4], [135, 4], [199, 4], [279, 12], [307, 4], [317, 28],
];

const rects = [
  ...ROW_1_DASHES.map(([x, w]) => `<rect x="${x}" y="0" width="${w}" height="2"/>`),
  ...ROW_2_PEBBLES.map(([x, w]) => `<rect x="${x}" y="${ROW_2}" width="${w}" height="2"/>`),
].join('');
const GROUND_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="${PERIOD}" height="14" viewBox="0 0 ${PERIOD} 14" shape-rendering="crispEdges" fill="#546942">${rects}</svg>`;
const GROUND_URL = `url("data:image/svg+xml,${encodeURIComponent(GROUND_SVG)}")`;

// 4px per 100ms walk frame is how far the paws move back; 2px at a time stays on the
// art's pixel grid.
const STEP_MS = 50;
const STEP_PX = 2;
const PRINT_EVERY_PX = 24;
const PRINT_X = 168; // under the back paws
const PRINT_Y = [295, 299]; // far and near paws
const PRINT_MS = 2600;
const PRINTS = 6; // more than can be visible at once

interface Print { x: number; y: number; at: number }

export default function Ground({ moving }: { moving: boolean }) {
  const lineRef = useRef<HTMLDivElement>(null);
  const printRefs = useRef<(HTMLDivElement | null)[]>([]);
  const scene = useRef({ offset: 0, prints: [] as Print[] });

  useEffect(() => {
    const s = scene.current;
    let last = performance.now();
    let carry = 0;
    let raf = 0;

    const loop = (now: number) => {
      if (moving) {
        carry += Math.min(100, Math.max(0, now - last));
        while (carry >= STEP_MS) {
          carry -= STEP_MS;
          s.offset += STEP_PX;
          for (const print of s.prints) print.x -= STEP_PX;
          if (s.offset % PRINT_EVERY_PX === 0) {
            s.prints.push({ x: PRINT_X, y: PRINT_Y[(s.offset / PRINT_EVERY_PX) % 2], at: now });
          }
        }
        if (lineRef.current) lineRef.current.style.backgroundPositionX = `${-(s.offset % PERIOD)}px`;
      }
      last = now;
      s.prints = s.prints.filter((p) => now - p.at < PRINT_MS);
      printRefs.current.forEach((el, i) => {
        if (!el) return;
        const print = s.prints[i];
        el.style.opacity = print ? String(1 - Math.max(0, now - print.at) / PRINT_MS) : '0';
        if (print) el.style.transform = `translate(${print.x}px, ${print.y}px)`;
      });
      // Standing still: run on only until the last print is gone.
      if (moving || s.prints.length > 0) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [moving]);

  return (
    <>
      <div
        ref={lineRef}
        className="absolute left-0 h-[14px]"
        style={{ top: TOP, width: WIDTH, backgroundImage: GROUND_URL, backgroundRepeat: 'repeat-x', backgroundSize: `${PERIOD}px 14px` }}
        data-ground
      />
      {Array.from({ length: PRINTS }, (_, i) => (
        <div
          key={i}
          ref={(el) => { printRefs.current[i] = el; }}
          aria-hidden
          className="absolute left-0 top-0 h-[2px] w-[6px] bg-[var(--lcd-pet)]"
          style={{ opacity: 0 }}
          data-print
        />
      ))}
    </>
  );
}
