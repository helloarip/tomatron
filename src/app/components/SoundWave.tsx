import { useEffect, useState } from "react";
import { Phase } from "../timer";
import dotOff from "../../assets/figma/dot-off.svg";
import dotOn from "../../assets/figma/dot-on.svg";

// Speaker "Sound Wave" (Figma node 1206:17050): 21 dots, 6px across on a 10px
// pitch, in a 5 × 5 grid without its corners (46 × 46).
//
// It animates only while sound is actually coming out (`audible`). The lit dots
// sit on their own layer above the unlit ones; that layer fades out over
// FADE_MS when audio stops (the wave keeps moving underneath until it's gone)
// and fades back in when audio resumes.
//
// `level` (0-1) is for later: when ambient audio runs through a Web Audio
// AnalyserNode, pass its level here and the dots follow the sound instead of
// the built-in animation.

const SIZE = 5;
const PITCH = 10;
const DOT = 6;
const FADE_MS = 300;
const isCorner = (row: number, column: number) => (row === 0 || row === SIZE - 1) && (column === 0 || column === SIZE - 1);
const DOTS = Array.from({ length: SIZE * SIZE }, (_, i) => ({ row: Math.floor(i / SIZE), column: i % SIZE }))
  .filter(({ row, column }) => !isCorner(row, column));

// Reduced motion: a still pattern (the two lit dots from the Figma mock plus the centre column).
const STATIC_PATTERN = [0, 1, 3, 2, 0];

interface SoundWaveProps {
  audible: boolean;
  phase: Phase;
  reducedMotion: boolean;
  level?: number;
}

export default function SoundWave({ audible, phase, reducedMotion, level }: SoundWaveProps) {
  // Keep animating through the fade-out so the wave fades rather than freezes.
  const [animating, setAnimating] = useState(audible);
  useEffect(() => {
    if (audible) {
      setAnimating(true);
      return;
    }
    const timeout = window.setTimeout(() => setAnimating(false), FADE_MS);
    return () => clearTimeout(timeout);
  }, [audible]);

  const animated = useWave(animating && !reducedMotion && level === undefined, phase);
  // Lit height (0-SIZE) per column, counted from the bottom row.
  const heights =
    level !== undefined ? Array(SIZE).fill(Math.round(Math.min(1, Math.max(0, level)) * SIZE))
    : reducedMotion ? STATIC_PATTERN
    : animated;

  return (
    <div className="relative size-[46px]" data-grill data-audible={audible || undefined}>
      <Dots lit={() => false} />
      <div
        aria-hidden
        className="absolute inset-0 transition-opacity ease-out motion-reduce:transition-none"
        style={{ opacity: audible ? 1 : 0, transitionDuration: `${FADE_MS}ms` }}
        data-grill-lit
      >
        <Dots lit={(row, column) => heights[column] > SIZE - 1 - row} litOnly />
      </div>
    </div>
  );
}

function Dots({ lit, litOnly = false }: { lit: (row: number, column: number) => boolean; litOnly?: boolean }) {
  return (
    <>
      {DOTS.map(({ row, column }) => {
        const on = lit(row, column);
        return (
          <img
            key={`${row}-${column}`}
            src={litOnly ? dotOn : dotOff}
            alt=""
            className={`absolute block size-[6px] ${litOnly && !on ? 'opacity-0' : ''}`}
            style={{ left: column * PITCH, top: row * PITCH, width: DOT, height: DOT }}
            data-lit={on || undefined}
            draggable={false}
          />
        );
      })}
    </>
  );
}

// Lit height per column, advancing while `active`.
//   focus: random equalizer bars
//   break: a smooth wave rolling right-to-left
function useWave(active: boolean, phase: Phase): number[] {
  const [heights, setHeights] = useState<number[]>(() => Array(SIZE).fill(0));

  useEffect(() => {
    if (!active) return;
    let step = 0;
    const frame = () => {
      step += 1;
      if (phase === 'break') {
        setHeights(Array.from({ length: SIZE }, (_, c) => Math.round((SIZE / 2) * (1 + Math.sin((c + step) * 0.9)))));
      } else {
        setHeights(Array.from({ length: SIZE }, () => Math.floor(Math.random() * (SIZE + 1))));
      }
    };
    frame();
    const interval = window.setInterval(frame, phase === 'break' ? 140 : 110);
    return () => clearInterval(interval);
  }, [active, phase]);

  return heights;
}
