// Settings defaults, validation and settings.json parsing. Pure (no fs/electron),
// so it can be unit-tested directly; main.cjs owns the actual file I/O and wires
// this in as the single source of truth for the main-process side (the renderer's
// copy lives in src/app/settings.ts).
const PET_OPTIONS = require('./pets.json').options;

const DEFAULT_SETTINGS = {
  workMinutes: 25,
  breakMinutes: 5,
  sessionGoal: 3,
  volume: 0.6,
  petType: 'cat',
  petStyle: 'pixel',
  theme: 'green',
  sound: 'lofi',
  muted: false,
};

const PET_STYLE_OPTIONS = ['pixel', 'dots'];
const THEME_OPTIONS = ['green', 'blue', 'yellow', 'orange', 'purple'];
const SOUND_OPTIONS = ['off', 'rain', 'lofi', 'synthwave'];
// Channels renamed: chip -> lofi, brown -> synthwave. Any other invalid value -> rain.
const RENAMED_SOUNDS = { chip: 'lofi', brown: 'synthwave' };

// Each setting's validator; anything that fails is ignored.
const VALIDATORS = {
  workMinutes: (v) => [10, 25, 60, 90, 120].includes(v),
  breakMinutes: (v) => [5, 10, 15, 30, 60].includes(v),
  sessionGoal: (v) => Number.isInteger(v) && v >= 1 && v <= 20,
  volume: (v) => typeof v === 'number' && v >= 0 && v <= 1,
  petType: (v) => PET_OPTIONS.includes(v),
  petStyle: (v) => PET_STYLE_OPTIONS.includes(v),
  theme: (v) => THEME_OPTIONS.includes(v),
  sound: (v) => SOUND_OPTIONS.includes(v),
  muted: (v) => typeof v === 'boolean',
};

function sanitize(partial) {
  const clean = {};
  for (const [key, value] of Object.entries(partial || {})) {
    if (VALIDATORS[key] && VALIDATORS[key](value)) clean[key] = value;
  }
  // Volume is shown as 5 blocks: snap any continuous value (e.g. from the old
  // slider) to the nearest 20% step.
  if ('volume' in clean) clean.volume = Math.round(clean.volume * 5) / 5;
  return clean;
}

// Parses the raw settings.json text (undefined if the file does not exist) into
// final settings, filling in anything missing or invalid with the defaults.
// needsRewrite is true when the stored file itself should be corrected (e.g. a
// renamed sound id or a pet that's no longer offered).
function resolveSettings(rawJson) {
  if (rawJson === undefined) return { settings: { ...DEFAULT_SETTINGS }, needsRewrite: false };
  try {
    const stored = JSON.parse(rawJson);
    const storedSound = stored.sound;
    if (storedSound !== undefined && !SOUND_OPTIONS.includes(storedSound)) {
      stored.sound = RENAMED_SOUNDS[storedSound] ?? 'rain';
    }
    const settings = { ...DEFAULT_SETTINGS, ...sanitize(stored) };
    const needsRewrite = (stored.petType !== undefined && stored.petType !== settings.petType) || stored.sound !== storedSound;
    return { settings, needsRewrite };
  } catch {
    return { settings: { ...DEFAULT_SETTINGS }, needsRewrite: false };
  }
}

module.exports = { DEFAULT_SETTINGS, SOUND_OPTIONS, RENAMED_SOUNDS, VALIDATORS, sanitize, resolveSettings };
