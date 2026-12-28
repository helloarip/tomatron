# Pet sprites

The LCD shows the selected pet centred on the ground (see
`src/app/components/CatSprite.tsx`). Sprites are picked up automatically by
`src/app/petSprites.ts` for every pet listed in `electron/pets.json`.

## Files

    src/assets/pets/<pet>/idle.gif    sitting / waiting
    src/assets/pets/<pet>/walk.gif    walking in place
    src/assets/pets/<pet>/sleep.gif   asleep, including its "z"
    src/assets/pets/<pet>/idle_1.png  first frame of each, shown when
    src/assets/pets/<pet>/walk_1.png  Reduce Motion is on
    src/assets/pets/<pet>/sleep_1.png

- `<pet>`: a name from `electron/pets.json` (currently only `cat`)
- Animation timing lives in the GIFs.
- Canvas sizes may differ per pose: each sprite is anchored by its bottom-centre,
  so put the feet on the bottom row of every canvas.

## Pixel grid

- Native pixel-art grid: 1 art pixel = 1 image pixel, hard edges, every pixel
  fully opaque or fully transparent.
- Shown at `SPRITE_SCALE` (2×) with `image-rendering: pixelated`.
- Colour: LCD ink `#546942` on a transparent background.

## Adding a pet

1. Add the four sprite pairs above under `src/assets/pets/<pet>/`.
2. Add `"<pet>"` to `options` in `electron/pets.json` (the menu, which shows the pet's
   name, and the saved-settings check both read that file).

With more than one pet in the list, the pet row shows its ‹ › carets and ←/→ switch pets.
