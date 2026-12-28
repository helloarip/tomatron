import { useEffect, useRef, useState } from "react";
import { PetType } from "../settings";
import { SpriteState, loadSprite, spriteSize, spritesFor } from "../petSprites";

// The pet, always in the same spot: horizontally centred on the LCD with its
// feet on the ground. Only the sprite changes with the state; walking is walk.gif
// playing in place while the ground scrolls past (see Ground).
//
// Sharpness: every sprite is shown at SPRITE_SCALE × its native size (one
// whole-number scale for all of them), with image-rendering: pixelated, on
// whole pixels. Sprites have different canvas sizes, so each is anchored by
// its bottom-centre.

export const SPRITE_SCALE = 2;
// LCD content box coordinates (Figma node 1206:16870, inside the 1px border).
const CENTER_X = 197;
const BOTTOM_Y = 287; // 9px below ground row 1 (y 278), as in Figma

interface CatSpriteProps {
  petType: PetType;
  state: SpriteState;
  reducedMotion: boolean;
}

interface Shown {
  src: string;
  state: SpriteState;
  width: number;
  height: number;
}

export default function CatSprite({ petType, state, reducedMotion }: CatSpriteProps) {
  const sprites = spritesFor(petType);
  const base = reducedMotion ? sprites.still[state] : sprites.gif[state];
  const [shown, setShown] = useState<Shown | null>(null);
  const play = useRef(0);

  useEffect(() => {
    let cancelled = false;
    // Chromium shares one animation timeline between all <img>s with the same
    // URL, so re-mounting alone would not restart a GIF. A fresh ?play=N URL
    // does. Decode it first, so the previous sprite stays up until the new
    // one is ready (no empty frame).
    play.current += 1;
    const src = reducedMotion ? base : `${base}${base.includes('?') ? '&' : '?'}play=${play.current}`;
    loadSprite(src).then((img) => {
      if (cancelled) return;
      const size = spriteSize(base) ?? { width: img.naturalWidth, height: img.naturalHeight };
      setShown({ src, state, ...size });
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [base, state, reducedMotion]);

  if (!shown) return null;
  const width = shown.width * SPRITE_SCALE;
  const height = shown.height * SPRITE_SCALE;
  return (
    <img
      key={shown.src}
      src={shown.src}
      alt=""
      className="pet-pixelated absolute"
      style={{ left: Math.round(CENTER_X - width / 2), top: BOTTOM_Y - height, width, height }}
      draggable={false}
      data-cat
      data-state={shown.state}
    />
  );
}
