import type { SessionEntry } from "./settings";

// Completed-focus-session log (stored by the Electron main process). Outside
// Electron (plain browser) there is no log: writing does nothing, reading is [].
export type { SessionEntry };

export function logSession(entry: SessionEntry): void {
  try {
    window.electronAPI?.logSession(entry);
  } catch {
    // logging must never affect the timer
  }
}

export async function getSessions(): Promise<SessionEntry[]> {
  try {
    return (await window.electronAPI?.getSessions()) ?? [];
  } catch {
    return [];
  }
}

export type ClearResult = { ok: true } | { ok: false; error: string };

// Delete the whole log. Outside Electron there is none, so there is nothing to fail.
export async function clearSessions(): Promise<ClearResult> {
  try {
    return (await window.electronAPI?.clearSessions()) ?? { ok: true };
  } catch (error) {
    return { ok: false, error: String((error as Error)?.message ?? error) };
  }
}
