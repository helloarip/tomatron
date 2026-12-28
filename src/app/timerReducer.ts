// Pure timer state machine (no React, audio or Electron), so it can be unit-tested
// with explicit timestamps. Re-exported from ./timer.
import type { SessionEntry } from "./settings";

// --- State machine --------------------------------------------------------
//
//   idle ──START──▶ focus ──00:00──▶ break ──00:00──▶ idle (session + 1)
//                     │                 │
//                     │ (last session)  └─RESET──▶ idle (session + 1)
//                     ├──00:00──▶ goalReached ──START──▶ focus (session 1)
//                     └─RESET──▶ idle (same session)      └─RESET──▶ idle (session 1)
//
// focus and break can each be running or paused (START/PAUSE toggles).
// Time is tracked as an absolute end timestamp while running, so it stays
// accurate when the window is hidden or throttled.

export type Phase = 'idle' | 'focus' | 'break' | 'goalReached';
export type TimerEvent = 'focusEnd' | 'breakEnd' | 'goalReached';

export interface TimerState {
  phase: Phase;
  session: number;
  running: boolean;
  // Absolute end time (ms since epoch) while running; null otherwise.
  endAt: number | null;
  // Remaining time while idle or paused.
  remainingMs: number;
  // Focus lengths (minutes) completed this round, for the goal summary.
  completedMinutes: number[];
  // Last transition that should be announced (chime + notification).
  // Focus sessions that finished in the tick that produced this event (more than
  // one if the app was asleep past several boundaries), with their real end times.
  event: { type: TimerEvent; id: number; finished?: SessionEntry[] } | null;
}

export interface TimerConfig {
  focusMs: number;
  breakMs: number;
  workMinutes: number;
  sessionGoal: number;
}

type Action =
  | { type: 'startPause'; now: number; config: TimerConfig }
  | { type: 'reset'; config: TimerConfig }
  | { type: 'tick'; now: number; config: TimerConfig }
  | { type: 'configChanged'; config: TimerConfig };

export function initialTimerState(config: TimerConfig): TimerState {
  return { phase: 'idle', session: 1, running: false, endAt: null, remainingMs: config.focusMs, completedMinutes: [], event: null };
}

function idleFor(state: TimerState, session: number, config: TimerConfig): TimerState {
  return { ...state, phase: 'idle', session, running: false, endAt: null, remainingMs: config.focusMs };
}

function announce(state: TimerState, type: TimerEvent): TimerState['event'] {
  return { type, id: (state.event?.id ?? 0) + 1 };
}

export function timerReducer(state: TimerState, action: Action): TimerState {
  const { config } = action;
  switch (action.type) {
    case 'startPause': {
      const { now } = action;
      if (state.phase === 'idle') {
        return { ...state, phase: 'focus', running: true, endAt: now + config.focusMs, completedMinutes: state.session === 1 ? [] : state.completedMinutes };
      }
      if (state.phase === 'goalReached') {
        return { ...state, phase: 'focus', session: 1, running: true, endAt: now + config.focusMs, remainingMs: config.focusMs, completedMinutes: [] };
      }
      if (state.running) {
        return { ...state, running: false, endAt: null, remainingMs: Math.max(0, (state.endAt ?? now) - now) };
      }
      return { ...state, running: true, endAt: now + state.remainingMs };
    }

    case 'reset': {
      if (state.phase === 'break') return idleFor(state, state.session + 1, config);
      if (state.phase === 'goalReached') return { ...idleFor(state, 1, config), completedMinutes: [] };
      return idleFor(state, state.session, config);
    }

    case 'tick': {
      // Apply every transition whose end time has passed. Each new phase starts
      // from the previous end time (not "now"), so a window that was hidden past
      // one or more boundaries lands in the right phase with the right time left.
      let next = state;
      const finished: SessionEntry[] = [];
      while (next.running && next.endAt !== null && next.endAt <= action.now) {
        const endedAt = next.endAt;
        if (next.phase === 'focus') {
          finished.push({ endedAt, minutes: config.workMinutes, goalReached: next.session >= config.sessionGoal });
          const completedMinutes = [...next.completedMinutes, config.workMinutes];
          if (next.session >= config.sessionGoal) {
            next = { ...next, phase: 'goalReached', running: false, endAt: null, remainingMs: 0, completedMinutes, event: announce(next, 'goalReached') };
          } else {
            next = { ...next, phase: 'break', running: true, endAt: endedAt + config.breakMs, completedMinutes, event: announce(next, 'focusEnd') };
          }
        } else {
          next = { ...idleFor(next, next.session + 1, config), event: announce(next, 'breakEnd') };
        }
      }
      if (finished.length > 0 && next.event) next = { ...next, event: { ...next.event, finished } };
      return next;
    }

    case 'configChanged': {
      // Length changes show immediately when idle; a started session keeps its
      // length and the new one applies from the next session.
      if (state.phase === 'idle' && state.remainingMs !== config.focusMs) {
        return { ...state, remainingMs: config.focusMs };
      }
      return state;
    }
  }
}

// Writes the focus sessions carried by a timer event, once per event id: the same
// event delivered again (a re-render, StrictMode's second effect run) logs nothing.
export function createEventLogger(log: (entry: SessionEntry) => void) {
  let lastId = 0;
  return (event: TimerState['event']): void => {
    if (!event || event.id === lastId) return;
    lastId = event.id;
    for (const entry of event.finished ?? []) log(entry);
  };
}
