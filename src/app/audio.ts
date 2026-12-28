import type { Phase } from "./timer";
import type { Settings } from "./settings";

// The one rule for "sound is actually coming out of the speaker": the timer is
// running (focus or break), the app isn't muted, volume is at least one block,
// and an ambient channel is selected. Drives the speaker grill and the ambient
// audio.
export function isAudible(
  timer: { phase: Phase; running: boolean },
  settings: Pick<Settings, 'muted' | 'volume' | 'sound'>,
): boolean {
  const sessionRunning = timer.running && (timer.phase === 'focus' || timer.phase === 'break');
  return sessionRunning && !settings.muted && settings.volume > 0 && settings.sound !== 'off';
}
