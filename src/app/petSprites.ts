import { PET_OPTIONS, type PetType } from "./settings";
import type { Phase } from "./timer";

// Pet sprites: src/assets/pets/<pet>/{idle,walk,sleep}.gif (animations, timing
// baked in) and {idle,walk,sleep}_1.png (first frames, for reduced motion).
// Picked up automatically for every pet in electron/pets.json.

export type SpriteState = 'idle' | 'walk' | 'sleep';
const STATES: SpriteState[] = ['idle', 'walk', 'sleep'];

// Which animation the pet shows for a timer state - the one place to change it.
//   idle         waiting for Start (and after Reset / after a break / goal reached)
//   focus        walking while running, sitting while paused
//   break        asleep for the whole break, running or paused (the only use of sleep)
export function getCatState(timer: { phase: Phase; running: boolean }): SpriteState {
  switch (timer.phase) {
    case 'focus': return timer.running ? 'walk' : 'idle';
    case 'break': return 'sleep';
    case 'idle':
    case 'goalReached':
      return 'idle';
  }
}

export interface PetSprites {
  gif: Record<SpriteState, string>;
  still: Record<SpriteState, string>;
}

// Dot-matrix version of a pet (src/assets/pets/<pet>/dots.json): per state, frames of
// rows of digits, one digit per dot: 0 off .. 4 full ink.
export interface DotFrame { ms: number; rows: string[] }
export type DotSprites = Record<SpriteState, DotFrame[]>;
const dotFiles = import.meta.glob('../assets/pets/*/dots.json', { eager: true, import: 'default' }) as Record<string, DotSprites>;

export function dotsFor(pet: PetType): DotSprites {
  return dotFiles[`../assets/pets/${pet}/dots.json`] ?? dotFiles[`../assets/pets/${PET_OPTIONS[0]}/dots.json`];
}

// GIFs must stay real files (not inlined data: URIs) so a ?play=N query can
// restart them from frame 1 (see CatSprite).
const gifFiles = import.meta.glob('../assets/pets/*/*.gif', { eager: true, query: '?url&no-inline', import: 'default' }) as Record<string, string>;
const stillFiles = import.meta.glob('../assets/pets/*/*_1.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

function setFor(pet: string): PetSprites | null {
  const gif: Partial<Record<SpriteState, string>> = {};
  const still: Partial<Record<SpriteState, string>> = {};
  for (const state of STATES) {
    gif[state] = gifFiles[`../assets/pets/${pet}/${state}.gif`];
    still[state] = stillFiles[`../assets/pets/${pet}/${state}_1.png`];
    if (!gif[state] || !still[state]) return null;
  }
  return { gif: gif as PetSprites['gif'], still: still as PetSprites['still'] };
}

// One sprite set per selectable pet. A pet in the list without its files is a
// mistake, so fail loudly rather than showing the wrong animal.
const SPRITES = new Map<PetType, PetSprites>(PET_OPTIONS.map((pet) => {
  const set = setFor(pet);
  if (!set) throw new Error(`Pet "${pet}" is in electron/pets.json but src/assets/pets/${pet}/{idle,walk,sleep}.gif and *_1.png are missing`);
  return [pet, set];
}));

export function spritesFor(pet: PetType): PetSprites {
  return SPRITES.get(pet) ?? SPRITES.get(PET_OPTIONS[0])!;
}

// Native pixel size of every sprite file, filled in by preloadPetSprites().
const sizes = new Map<string, { width: number; height: number }>();

export function spriteSize(url: string) {
  return sizes.get(url.split('?')[0]);
}

export function loadSprite(url: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = url;
  return img.decode().then(() => {
    sizes.set(url.split('?')[0], { width: img.naturalWidth, height: img.naturalHeight });
    return img;
  });
}

// Called once at startup so switching states never waits on a file.
export function preloadPetSprites(): Promise<unknown> {
  return Promise.allSettled([...Object.values(gifFiles), ...Object.values(stillFiles)].map(loadSprite));
}
