// Report screen calculations. Pure: no React, no Electron. Days are local-time
// calendar days, computed from the timestamps at call time.

export interface ReportEntry {
  endedAt: number;
  minutes: number;
  goalReached: boolean;
}

export interface TodayStats {
  minutes: number;
  sessions: number;
  goal: number;
}

export interface WeekDay {
  date: number; // start of that local day (epoch ms)
  sessions: number;
  isToday: boolean;
  isFuture: boolean;
}

export interface WeekStats {
  days: WeekDay[]; // Mon..Sun
  totalMinutes: number;
  streak: number;
}

export const MAX_BLOCKS = 10;

// Same retention as the log on disk (electron/sessionLog.cjs).
const RETENTION_MS = 84 * 24 * 60 * 60 * 1000;

// Entries come from a file: drop anything malformed or older than the retention
// window instead of letting it throw or turn a total into NaN.
function usable(sessions: readonly ReportEntry[] | null | undefined, now: number): ReportEntry[] {
  if (!Array.isArray(sessions)) return [];
  return sessions.filter((s) =>
    !!s && typeof s === 'object' &&
    Number.isFinite(s.endedAt) && s.endedAt >= now - RETENTION_MS &&
    Number.isFinite(s.minutes) && s.minutes > 0 &&
    typeof s.goalReached === 'boolean');
}

export function startOfLocalDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// Start of the local day `delta` calendar days away (DST-safe).
function addDays(dayStart: number, delta: number): number {
  const d = new Date(dayStart);
  d.setDate(d.getDate() + delta);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function getTodayStats(entries: readonly ReportEntry[], now: number, sessionGoal: number): TodayStats {
  const sessions = usable(entries, now);
  const start = startOfLocalDay(now);
  const end = addDays(start, 1);
  let minutes = 0;
  let count = 0;
  for (const s of sessions) {
    if (s.endedAt >= start && s.endedAt < end) {
      minutes += s.minutes;
      count += 1;
    }
  }
  return { minutes, sessions: count, goal: sessionGoal };
}

function streakFrom(sessions: readonly ReportEntry[], today: number): number {
  const goalDays = new Set<number>();
  for (const s of sessions) if (s.goalReached) goalDays.add(startOfLocalDay(s.endedAt));
  // Today not reached yet: start from yesterday so the streak isn't shown as broken.
  let day = goalDays.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (goalDays.has(day)) {
    streak += 1;
    day = addDays(day, -1);
  }
  return streak;
}

export function getWeekStats(entries: readonly ReportEntry[], now: number): WeekStats {
  const sessions = usable(entries, now);
  const today = startOfLocalDay(now);
  const sinceMonday = (new Date(today).getDay() + 6) % 7; // Mon = 0 .. Sun = 6
  const monday = addDays(today, -sinceMonday);
  const days: WeekDay[] = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    return { date, sessions: 0, isToday: date === today, isFuture: date > today };
  });
  const weekEnd = addDays(monday, 7);
  let totalMinutes = 0;
  for (const s of sessions) {
    if (s.endedAt < monday || s.endedAt >= weekEnd) continue;
    totalMinutes += s.minutes;
    const day = days.find((d, i) => s.endedAt >= d.date && s.endedAt < (i < 6 ? days[i + 1].date : weekEnd));
    if (day) day.sessions += 1;
  }
  return { days, totalMinutes, streak: streakFrom(sessions, today) };
}

// "0m", "45m", "1h 15m", "2h"
export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function formatStreak(days: number): string {
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}

// One block per session, at most MAX_BLOCKS; the rest is the "+N" label.
export function chartBlocks(sessions: number): { blocks: number; overflow: string } {
  const blocks = Math.min(MAX_BLOCKS, Math.max(0, sessions));
  return { blocks, overflow: sessions > MAX_BLOCKS ? `+${sessions - MAX_BLOCKS}` : '' };
}
