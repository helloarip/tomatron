import { useEffect, useRef } from "react";
import { PetType } from "../settings";
import { DotFrame, SpriteState, dotsFor } from "../petSprites";
import { ROW_1_DASHES, ROW_2_PEBBLES } from "./Ground";

// The "dots" pet style: pet and ground drawn as a dot matrix on one canvas.
//
// What makes it read as smooth: a dot switches on at once (the pet stays sharp) but
// fades out; everything moves in whole dots; and while the pet walks, the ground
// scrolls one dot per step and paw prints fade away behind it. When the pose changes,
// the new one sweeps in from tail to head.
// Reduced motion: the first frame of the pose, nothing moves.

// LCD content box coordinates (inside the 1px border), as in CatSprite and Ground.
const WIDTH = 394;
const PITCH = 4; // one dot = 2 × 2 sprite pixels, so both styles are the same size
const DOT = 3.2;
const RADIUS = 0.9;
const COLS = 98;
const ROWS = 29;
const FEET = 24; // the row below the pet's feet
const LEFT = 1;
const TOP = 191; // puts the feet on y 287, like CatSprite
const HEIGHT = ROWS * PITCH;

const LEVELS = [0, 0.08, 0.25, 0.8, 1]; // dots.json digit -> opacity

const STEP_MS = 100; // the ground moves one dot per walk frame
const STEPS_PER_PRINT = 6;
const PRINT_COL = 42; // under the back paws
const PRINT_MS = 2600;
const GHOST_MS = 240; // full ink to nothing
const GHOST_MAX = 0.45; // a dot that switches off starts fading from here...
const GHOST_MAX_SWEEP = 0.7; // ...or from here while the pose changes
const SWEEP_MS = 420;
const SWEEP_FROM = 30; // columns the pet can cover
const SWEEP_COLS = 38;

function groundRow(dashes: [number, number][], level: number): Float32Array {
  const row = new Float32Array(COLS);
  for (const [x, w] of dashes) {
    const from = Math.round(x / PITCH);
    const to = Math.min(COLS, from + Math.max(1, Math.round(w / PITCH)));
    row.fill(level, from, to);
  }
  return row;
}
const GROUND = groundRow(ROW_1_DASHES, 0.5);
const PEBBLES = groundRow(ROW_2_PEBBLES, 0.3);

function frameAt(frames: DotFrame[], elapsed: number): DotFrame {
  let t = elapsed % frames.reduce((sum, f) => sum + f.ms, 0);
  for (const frame of frames) {
    if (t < frame.ms) return frame;
    t -= frame.ms;
  }
  return frames[0];
}

function paint(target: Float32Array, frame: DotFrame) {
  target.fill(0);
  const { rows } = frame;
  const left = Math.round((COLS - rows[0].length) / 2);
  const top = FEET - rows.length;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) target[(top + y) * COLS + left + x] = LEVELS[Number(row[x])];
  });
}

// Everything that must survive a pose change (the prints keep fading, the ground
// stays where it stopped).
interface Scene {
  pet: Float32Array; // the pose being shown
  before: Float32Array; // the pose it sweeps over
  lit: Float32Array; // current brightness of each pet dot
  prints: { col: number; row: number; at: number }[];
  scroll: number;
  walked: number;
  started: boolean;
}

interface DotPetProps {
  petType: PetType;
  state: SpriteState;
  reducedMotion: boolean;
}

export default function DotPet({ petType, state, reducedMotion }: DotPetProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<Scene | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const scene = (sceneRef.current ??= {
      pet: new Float32Array(COLS * ROWS),
      before: new Float32Array(COLS * ROWS),
      lit: new Float32Array(COLS * ROWS),
      prints: [],
      scroll: 0,
      walked: 0,
      started: false,
    });
    const frames = dotsFor(petType)[state];
    const ink = getComputedStyle(canvas).color; // the theme's --lcd-dots
    const start = performance.now();
    const sweep = scene.started && !reducedMotion;
    scene.started = true;
    scene.before.set(scene.pet);
    const walking = state === 'walk' && !reducedMotion;
    const opacity = new Float32Array(COLS * ROWS);
    const drawn = new Float32Array(COLS * ROWS).fill(-1);
    let drawnRatio = 0;
    let last = start;
    let raf = 0;

    const draw = () => {
      const ratio = window.devicePixelRatio || 1;
      // Nothing changed since the last frame (a sitting pet mostly holds still).
      if (ratio === drawnRatio && opacity.every((v, i) => v === drawn[i])) return;
      if (ratio !== drawnRatio) {
        canvas.width = Math.round(WIDTH * ratio);
        canvas.height = Math.round(HEIGHT * ratio);
        drawnRatio = ratio;
      }
      drawn.set(opacity);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      ctx.fillStyle = ink;
      const inset = (PITCH - DOT) / 2;
      for (let i = 0; i < opacity.length; i++) {
        if (opacity[i] < 0.02) continue;
        ctx.globalAlpha = Math.min(1, opacity[i]);
        ctx.beginPath();
        ctx.roundRect(LEFT + (i % COLS) * PITCH + inset, Math.floor(i / COLS) * PITCH + inset, DOT, DOT, RADIUS);
        ctx.fill();
      }
    };

    const update = (now: number) => {
      const dt = Math.min(100, Math.max(0, now - last));
      last = now;
      const elapsed = Math.max(0, now - start);
      paint(scene.pet, reducedMotion ? frames[0] : frameAt(frames, elapsed));

      if (walking) {
        scene.walked += dt;
        while (scene.walked >= STEP_MS) {
          scene.walked -= STEP_MS;
          scene.scroll += 1;
          for (const print of scene.prints) print.col -= 1;
          if (scene.scroll % STEPS_PER_PRINT === 0) {
            const nearPaw = scene.scroll % (STEPS_PER_PRINT * 2) === 0;
            scene.prints.push({ col: PRINT_COL, row: FEET + (nearPaw ? 2 : 1), at: now });
          }
        }
      }
      scene.prints = reducedMotion ? [] : scene.prints.filter((p) => now - p.at < PRINT_MS && p.col > -2);

      // Pet: on at once, off slowly.
      const ghostMax = sweep && elapsed < SWEEP_MS * 1.5 ? GHOST_MAX_SWEEP : GHOST_MAX;
      for (let i = 0; i < scene.lit.length; i++) {
        const swept = !sweep || elapsed > (((i % COLS) - SWEEP_FROM) / SWEEP_COLS) * SWEEP_MS;
        const want = swept ? scene.pet[i] : scene.before[i];
        const fading = reducedMotion ? 0 : Math.min(scene.lit[i], ghostMax) - dt / GHOST_MS;
        scene.lit[i] = want >= scene.lit[i] ? want : Math.max(want, fading);
      }
      opacity.set(scene.lit);

      // Ground, pebbles and prints go behind the pet; the ground line does not show
      // through the gaps inside it (between the legs, light lines).
      const line = (FEET - 2) * COLS;
      let first = COLS;
      let end = -1;
      for (let c = 0; c < COLS; c++) {
        if (scene.pet[line + c] > 0) { first = Math.min(first, c); end = c; }
      }
      const behind = (row: number, col: number, value: number) => {
        const i = row * COLS + col;
        opacity[i] = Math.max(opacity[i], value);
      };
      for (let c = 0; c < COLS; c++) {
        const source = (c + scene.scroll) % COLS;
        if (c < first || c > end) behind(FEET - 2, c, GROUND[source]);
        behind(FEET + 3, c, PEBBLES[source]);
      }
      for (const print of scene.prints) {
        for (const c of [print.col, print.col + 1]) if (c >= 0) behind(print.row, c, 1 - Math.max(0, now - print.at) / PRINT_MS);
      }
      draw();
    };

    update(start);
    if (reducedMotion) return;
    const loop = (now: number) => { update(now); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [petType, state, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="absolute left-0 pointer-events-none"
      style={{ top: TOP, width: WIDTH, height: HEIGHT, color: 'var(--lcd-dots)' }}
      data-dot-pet={petType}
      data-state={state}
    />
  );
}
