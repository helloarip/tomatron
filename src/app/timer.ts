/// <reference types="vite/client" />
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { SoundChannel } from "./settings";
import { isAudible } from "./audio";
import { setAmbient, setAmbientDuck } from "../audio/ambient";
import { playEnd, playTick } from "../audio/uiSfx";
import { logSession } from "./sessions";

import {
  createEventLogger, initialTimerState, timerReducer,
  type Phase, type TimerConfig, type TimerEvent, type TimerState,
} from "./timerReducer";
export { createEventLogger, initialTimerState, timerReducer };
export type { Phase, TimerConfig, TimerEvent, TimerState };

// --- Dev-only speed multiplier ---------------------------------------------
// `?speed=60` makes a minute last one second. Only honoured by the Vite dev
// server (import.meta.env.DEV); production builds always run in real time.
function readSpeed(): number {
  if (!import.meta.env.DEV) return 1;
  const speed = Number(new URLSearchParams(window.location.search).get('speed'));
  return Number.isFinite(speed) && speed > 0 ? speed : 1;
}
const SPEED = readSpeed();

// --- Sound ------------------------------------------------------------------

const COUNTDOWN_SECONDS = 5;
const LAST_TICK_RATE = 1.26; // about +4 semitones
const AMBIENT_DUCK = 0.3; // ambient level during the countdown and the end sound
const AMBIENT_RESTORE_MS = 800;

const NOTIFICATIONS: Record<TimerEvent, (session: number, goal: number) => [string, string]> = {
  focusEnd: () => ['Focus session complete', 'Time for a break!'],
  breakEnd: (session) => ['Break complete', `Session ${session} is ready when you are.`],
  goalReached: (_session, goal) => ['Goal reached', `${goal} ${goal === 1 ? 'session' : 'sessions'} done. Nice work!`],
};

// --- Hook -------------------------------------------------------------------

export interface PomodoroTimer {
  phase: Phase;
  session: number;
  running: boolean;
  // Seconds shown on the LCD (rounded up, so 00:00 only appears at the end).
  displaySeconds: number;
  completedMinutes: number[];
  // Ambient sound is playing (see isAudible); the speaker grill follows this.
  audible: boolean;
  startPause: () => void;
  reset: () => void;
}

interface Options {
  workMinutes: number;
  breakMinutes: number;
  sessionGoal: number;
  volume: number;
  sound: SoundChannel;
  muted: boolean;
}

export function usePomodoro({ workMinutes, breakMinutes, sessionGoal, volume, sound, muted }: Options): PomodoroTimer {
  const config: TimerConfig = {
    focusMs: (workMinutes * 60_000) / SPEED,
    breakMs: (breakMinutes * 60_000) / SPEED,
    workMinutes,
    sessionGoal,
  };
  const configRef = useRef(config);
  configRef.current = config;

  const [state, dispatch] = useReducer(timerReducer, config, initialTimerState);
  // Bumped by the interval below purely to re-render; time is read from the clock.
  const [, setRenderTick] = useState(0);

  useEffect(() => {
    dispatch({ type: 'configChanged', config: configRef.current });
  }, [config.focusMs, config.breakMs, workMinutes, sessionGoal]);

  // While running, re-check the clock several times a second. The interval only
  // triggers re-renders; the remaining time always comes from endAt - now.
  useEffect(() => {
    if (!state.running) return;
    const check = () => {
      setRenderTick((n) => n + 1);
      dispatch({ type: 'tick', now: Date.now(), config: configRef.current });
    };
    check();
    const interval = window.setInterval(check, 250);
    return () => clearInterval(interval);
  }, [state.running, state.endAt]);

  const remainingMs = state.running && state.endAt !== null ? Math.max(0, state.endAt - Date.now()) : state.remainingMs;
  const displaySeconds = Math.ceil(remainingMs / 1000 - 1e-6);
  const audible = isAudible(state, { muted, volume, sound });

  // End sound + OS notification on each transition (alerts follow mute and
  // volume, not the ambient channel). The ambient stays ducked while the end
  // sound plays, then comes back up.
  const soundRef = useRef({ muted, volume });
  soundRef.current = { muted, volume };
  const endHold = useRef<number | null>(null);
  const logEvent = useRef(createEventLogger(logSession)).current;
  useEffect(() => {
    if (!state.event) return;
    // Log the finished focus session(s) once per event (effects run twice in StrictMode dev).
    logEvent(state.event);
    if (!soundRef.current.muted) {
      const seconds = playEnd({ volume: soundRef.current.volume });
      if (seconds > 0) {
        setAmbientDuck(AMBIENT_DUCK);
        if (endHold.current !== null) clearTimeout(endHold.current);
        endHold.current = window.setTimeout(() => {
          endHold.current = null;
          setAmbientDuck(1, AMBIENT_RESTORE_MS);
        }, seconds * 1000);
      }
    }
    const [title, body] = NOTIFICATIONS[state.event.type](state.session, configRef.current.sessionGoal);
    window.electronAPI?.notifySessionComplete(title, body);
  }, [state.event?.id]);
  useEffect(() => () => { if (endHold.current !== null) clearTimeout(endHold.current); }, []);

  // Last five displayed seconds of a running focus session.
  const countdown = state.phase === 'focus' && state.running && displaySeconds >= 1 && displaySeconds <= COUNTDOWN_SECONDS;

  // Tick on every change of the displayed second (5, 4, 3, 2, 1); the last one
  // is higher. Driven by displaySeconds so it always matches the digits, and a
  // pause, reset or Start does not tick by itself.
  useEffect(() => {
    if (!countdown || soundRef.current.muted) return;
    playTick({ volume: soundRef.current.volume, rate: displaySeconds === 1 ? LAST_TICK_RATE : 1 });
  }, [displaySeconds]);

  // Duck the ambient during the countdown; restore it when the countdown ends
  // (unless the end sound is still playing, which restores it itself).
  useEffect(() => {
    if (countdown) setAmbientDuck(AMBIENT_DUCK, 300);
    else if (endHold.current === null) setAmbientDuck(1, AMBIENT_RESTORE_MS);
  }, [countdown]);

  // Ambient audio (src/audio/ambient.ts): plays exactly when the session is
  // audible, on the selected channel, at the master volume.
  useEffect(() => {
    setAmbient(audible && sound !== 'off' ? sound : null, volume);
  }, [audible, sound, volume]);
  useEffect(() => () => setAmbient(null, 0), []);

  // Keep the Electron menu-bar label in sync (no-op outside Electron).
  useEffect(() => {
    window.electronAPI?.updateTimer(displaySeconds, state.phase);
  }, [displaySeconds, state.phase]);

  const startPause = useCallback(() => dispatch({ type: 'startPause', now: Date.now(), config: configRef.current }), []);
  const reset = useCallback(() => dispatch({ type: 'reset', config: configRef.current }), []);

  return {
    phase: state.phase,
    session: state.session,
    running: state.running,
    displaySeconds,
    completedMinutes: state.completedMinutes,
    audible,
    startPause,
    reset,
  };
}

// --- LCD text -----------------------------------------------------------------

export function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function lcdLabel(timer: PomodoroTimer): string {
  if (timer.phase === 'break') return 'break';
  if (timer.phase === 'goalReached') return 'goal done';
  return `session ${timer.session}`;
}

// Goal summary, e.g. "2×25". If lengths changed mid-round, the total minutes.
export function lcdTime(timer: PomodoroTimer): string {
  if (timer.phase !== 'goalReached') return formatTime(timer.displaySeconds);
  const done = timer.completedMinutes;
  if (done.length > 0 && done.every((m) => m === done[0])) return `${done.length}×${done[0]}`;
  return `${done.reduce((a, b) => a + b, 0)}m`;
}
