// Behaviour of the two "reset report" result screens, without React or the DOM so it
// can be unit-tested with fake timers.
//   success ("history deleted"): ignores every key and click, goes back to the Report
//     by itself after SUCCESS_MS, exactly once.
//   error ("could not delete"): no timer; only B / Esc (or the footer) go back.

export const SUCCESS_MS = 1200;

export type MessageMode = 'success' | 'error';

export interface Timers {
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (id: unknown) => void;
}

export interface KeyInput {
  key: string;
  repeat?: boolean;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
}

const realTimers: Timers = {
  setTimeout: (fn, ms) => window.setTimeout(fn, ms),
  clearTimeout: (id) => window.clearTimeout(id as number),
};

export function createMessageController(mode: MessageMode, onDone: () => void, timers: Timers = realTimers) {
  let finished = false;
  let timer: unknown = null;

  const finish = () => {
    if (finished) return false; // the timer and a key/click can never both fire
    finished = true;
    if (timer !== null) { timers.clearTimeout(timer); timer = null; }
    onDone();
    return true;
  };

  return {
    // Call when the screen appears.
    start() {
      if (mode === 'success' && !finished && timer === null) timer = timers.setTimeout(finish, SUCCESS_MS);
    },
    // Call when the screen goes away (unmount): nothing can fire afterwards.
    stop() {
      finished = true;
      if (timer !== null) { timers.clearTimeout(timer); timer = null; }
    },
    // Returns true when the key made the screen go back.
    key(input: KeyInput) {
      if (mode !== 'error') return false;
      if (input.metaKey || input.ctrlKey || input.altKey || input.repeat) return false;
      const key = input.key.length === 1 ? input.key.toLowerCase() : input.key;
      return key === 'b' || key === 'Escape' ? finish() : false;
    },
    // Footer click: only the error screen has a footer.
    click() {
      return mode === 'error' ? finish() : false;
    },
  };
}
