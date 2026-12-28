import { useCallback, useEffect, useState } from "react";

// The selectable pets live in electron/pets.json (the main process validates saved
// settings against the same list). Add a pet there, plus its sprite files under
// src/assets/pets/<pet>/, and the menu (which shows the pet's name) and sprites
// pick it up.
import petList from "../../electron/pets.json";

export type PetType = string;
export const PET_OPTIONS: readonly PetType[] = petList.options;

// How the pet is drawn: pixel art (GIFs) or a dot matrix (see DotPet).
export type PetStyle = 'pixel' | 'dots';
export const PET_STYLE_OPTIONS: readonly PetStyle[] = ['pixel', 'dots'];

// Colour of the device and its LCD (src/styles/themes.css).
export type Theme = 'green' | 'blue' | 'yellow' | 'orange' | 'purple';
export const THEME_OPTIONS: readonly Theme[] = ['green', 'blue', 'yellow', 'orange', 'purple'];

// Ambient sound channel: ch0 off, ch1 rain, ch2 lo-fi hip hop, ch3 synthwave
// (files and playback: src/audio/ambient.ts).
export type SoundChannel = 'off' | 'rain' | 'lofi' | 'synthwave';

export interface Settings {
  workMinutes: number;
  breakMinutes: number;
  sessionGoal: number;
  // 0-1 in 20% steps (0-5 volume blocks).
  volume: number;
  petType: PetType;
  petStyle: PetStyle;
  theme: Theme;
  sound: SoundChannel;
  // Sound keycap (and the M key).
  muted: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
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

export const WORK_OPTIONS = [10, 25, 60, 90, 120];
export const BREAK_OPTIONS = [5, 10, 15, 30, 60];
export const GOAL_MIN = 1;
export const GOAL_MAX = 20;
export const SOUND_OPTIONS: SoundChannel[] = ['off', 'rain', 'lofi', 'synthwave'];
export const VOLUME_STEPS = 5;

// Volume is stored as 0-1; the menu shows it as 0-5 blocks.
export const volumeToLevel = (volume: number) => Math.max(0, Math.min(VOLUME_STEPS, Math.round(volume * VOLUME_STEPS)));
export const levelToVolume = (level: number) => Math.max(0, Math.min(VOLUME_STEPS, level)) / VOLUME_STEPS;

// One finished focus session (epoch ms; the local day is worked out when reading).
export interface SessionEntry {
  endedAt: number;
  minutes: number;
  goalReached: boolean;
}

interface ElectronAPI {
  updateTimer: (timeLeft: number, sessionType: string) => void;
  notifySessionComplete: (title: string, body: string) => void;
  logSession: (entry: SessionEntry) => void;
  getSessions: () => Promise<SessionEntry[]>;
  clearSessions: () => Promise<{ ok: true } | { ok: false; error: string }>;
  getSettings: () => Promise<Settings>;
  updateSettings: (partial: Partial<Settings>) => Promise<Settings>;
  onSettingsChanged: (callback: (settings: Settings) => void) => () => void;
  hideWindow: () => void;
  minimizeWindow: () => void;
  // ⌘, from the app menu; returns an unsubscribe function.
  onToggleMenu: (callback: () => void) => () => void;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

// Channels renamed: chip -> lofi, brown -> synthwave. Anything else invalid -> rain.
const RENAMED_SOUNDS: Record<string, SoundChannel> = { chip: 'lofi', brown: 'synthwave' };
const migrateSound = (value: unknown): SoundChannel =>
  SOUND_OPTIONS.includes(value as SoundChannel) ? (value as SoundChannel) : RENAMED_SOUNDS[value as string] ?? 'rain';

// Fill in settings added since the file was saved, and snap volume to a block step.
function normalize(settings: Settings): Settings {
  const merged = { ...DEFAULT_SETTINGS, ...settings };
  return {
    ...merged,
    sound: migrateSound(merged.sound),
    volume: levelToVolume(volumeToLevel(merged.volume)),
    // A pet that is no longer offered falls back to the default.
    petType: PET_OPTIONS.includes(merged.petType) ? merged.petType : DEFAULT_SETTINGS.petType,
    petStyle: PET_STYLE_OPTIONS.includes(merged.petStyle) ? merged.petStyle : DEFAULT_SETTINGS.petStyle,
    theme: THEME_OPTIONS.includes(merged.theme) ? merged.theme : DEFAULT_SETTINGS.theme,
  };
}

// In Electron, settings live in the main process (persisted to userData).
// In a plain browser (npm run dev), they live in this component's state.
// Returns null until the Electron settings have loaded.
export function useSettings(): [Settings | null, (partial: Partial<Settings>) => void] {
  const api = window.electronAPI;
  const [settings, setSettings] = useState<Settings | null>(api ? null : DEFAULT_SETTINGS);

  useEffect(() => {
    if (!api) return;
    api.getSettings().then((loaded) => setSettings(normalize(loaded)));
    return api.onSettingsChanged((changed) => setSettings(normalize(changed)));
  }, [api]);

  const update = useCallback((partial: Partial<Settings>) => {
    // Apply locally right away; the main process broadcasts to the other windows.
    setSettings((current) => (current ? { ...current, ...partial } : current));
    api?.updateSettings(partial);
  }, [api]);

  return [settings, update];
}
