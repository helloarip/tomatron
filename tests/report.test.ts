// Unit tests for src/app/report.ts. Run: npm run test:unit  (node:test, no dependencies;
// needs Node >= 22.18 for built-in TypeScript stripping). `now` is always passed in,
// and all dates are built from LOCAL components, so the suite is independent of the
// real clock and passes under any TZ (run it under Asia/Jakarta and America/Los_Angeles).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chartBlocks, formatDuration, formatStreak, getTodayStats, getWeekStats, startOfLocalDay, type ReportEntry } from '../src/app/report.ts';

const at = (y: number, m: number, d: number, h = 12, mi = 0) => new Date(y, m - 1, d, h, mi).getTime();
const entry = (endedAt: number, minutes = 25, goalReached = false): ReportEntry => ({ endedAt, minutes, goalReached });
const many = (n: number, endedAt: (i: number) => number, minutes = 25) => Array.from({ length: n }, (_, i) => entry(endedAt(i), minutes));

// Friday 9 Oct 2026, 15:00 local. Week: Mon 5 .. Sun 11.
const FRI = at(2026, 10, 9, 15);

test('no sessions', () => {
  assert.deepEqual(getTodayStats([], FRI, 4), { minutes: 0, sessions: 0, goal: 4 });
  assert.equal(formatDuration(getTodayStats([], FRI, 4).minutes), '0m');
  const w = getWeekStats([], FRI);
  assert.equal(formatDuration(w.totalMinutes), '0m');
  assert.equal(w.streak, 0);
  assert.equal(w.days.length, 7);
  assert.ok(w.days.every((d) => d.sessions === 0));
});

test('today: one and several sessions, local-day sums', () => {
  assert.deepEqual(getTodayStats([entry(at(2026, 10, 9, 9))], FRI, 4), { minutes: 25, sessions: 1, goal: 4 });
  const s = [entry(at(2026, 10, 9, 8), 25), entry(at(2026, 10, 9, 10), 25), entry(at(2026, 10, 9, 12), 15)];
  const t = getTodayStats(s, FRI, 4);
  assert.equal(t.minutes, 65);
  assert.equal(formatDuration(t.minutes), '1h 5m');
});

test('formatDuration', () => {
  assert.deepEqual([0, 1, 45, 59, 60, 65, 75, 120, 125, 760].map(formatDuration), ['0m', '1m', '45m', '59m', '1h', '1h 5m', '1h 15m', '2h', '2h 5m', '12h 40m']);
});

test('formatStreak singular/plural', () => {
  assert.deepEqual([0, 1, 2, 3, 10].map(formatStreak), ['0 days', '1 day', '2 days', '3 days', '10 days']);
});

test('23:59 yesterday vs 00:01 today', () => {
  const s = [entry(at(2026, 10, 8, 23, 59)), entry(at(2026, 10, 9, 0, 1))];
  assert.equal(getTodayStats(s, FRI, 4).sessions, 1);
  assert.equal(getTodayStats(s, at(2026, 10, 8, 23, 59), 4).sessions, 1); // same pair seen on Thursday night
  assert.equal(getTodayStats(s, at(2026, 10, 9, 0, 1), 4).sessions, 1); // and just after midnight
  const w = getWeekStats(s, FRI);
  assert.equal(w.days[3].sessions, 1); // Thu
  assert.equal(w.days[4].sessions, 1); // Fri
});

test('week boundary: Sunday 23:59 is the previous week, Monday 00:00 starts the week', () => {
  const s = [entry(at(2026, 10, 4, 23, 59)), entry(at(2026, 10, 5, 0, 0)), entry(at(2026, 10, 11, 23, 59)), entry(at(2026, 10, 12, 0, 0))];
  const w = getWeekStats(s, FRI);
  assert.equal(new Date(w.days[0].date).getDay(), 1); // week starts on Monday
  assert.equal(new Date(w.days[6].date).getDay(), 0);
  assert.equal(w.days[0].sessions, 1); // Mon 5, 00:00 (Sun 4 excluded)
  assert.equal(w.days[6].sessions, 1); // Sun 11, 23:59 (Mon 12 excluded)
  assert.equal(w.totalMinutes, 50);
  // Seen from Sunday 11 Oct, the week is still Mon 5..Sun 11; from Monday 12 Oct a new week begins.
  assert.equal(new Date(getWeekStats(s, at(2026, 10, 11, 20)).days[0].date).getDate(), 5);
  const next = getWeekStats(s, at(2026, 10, 12, 8));
  assert.equal(new Date(next.days[0].date).getDate(), 12);
  assert.equal(next.days[0].isToday, true);
  assert.equal(next.totalMinutes, 25);
});

test('Mon/Tue/Wed filled, today Friday: Thu/Fri empty, Sat/Sun future', () => {
  const s = [entry(at(2026, 10, 5, 9)), entry(at(2026, 10, 6, 9)), entry(at(2026, 10, 6, 10)), entry(at(2026, 10, 7, 9))];
  const w = getWeekStats(s, FRI);
  assert.deepEqual(w.days.map((d) => d.sessions), [1, 2, 1, 0, 0, 0, 0]);
  assert.deepEqual(w.days.map((d) => d.isToday), [false, false, false, false, true, false, false]);
  assert.deepEqual(w.days.map((d) => d.isFuture), [false, false, false, false, false, true, true]);
  assert.equal(w.totalMinutes, 100);
  // Friday filled too
  assert.equal(getWeekStats([...s, entry(at(2026, 10, 9, 9))], FRI).days[4].sessions, 1);
});

test('overflow blocks: 0, 1, 10, 11, 12 sessions', () => {
  assert.deepEqual(chartBlocks(0), { blocks: 0, overflow: '' });
  assert.deepEqual(chartBlocks(1), { blocks: 1, overflow: '' });
  assert.deepEqual(chartBlocks(10), { blocks: 10, overflow: '' });
  assert.deepEqual(chartBlocks(11), { blocks: 10, overflow: '+1' });
  assert.deepEqual(chartBlocks(12), { blocks: 10, overflow: '+2' });
  const w = getWeekStats(many(12, (i) => at(2026, 10, 7, 8, i)), FRI);
  assert.equal(w.days[2].sessions, 12);
  assert.deepEqual(chartBlocks(w.days[2].sessions), { blocks: 10, overflow: '+2' });
});

test('session length does not change the block count', () => {
  const w = getWeekStats([entry(at(2026, 10, 6, 9), 5), entry(at(2026, 10, 7, 9), 90)], FRI);
  assert.equal(chartBlocks(w.days[1].sessions).blocks, 1);
  assert.equal(chartBlocks(w.days[2].sessions).blocks, 1);
  assert.equal(w.totalMinutes, 95);
});

test('streak', () => {
  const g = (day: number, goal = true) => entry(at(2026, 10, day, 10), 25, goal);
  assert.equal(getWeekStats([g(9), g(8), g(7)], FRI).streak, 3); // including today
  assert.equal(getWeekStats([g(8), g(7), g(6)], FRI).streak, 3); // today has nothing yet: counted from yesterday
  assert.equal(getWeekStats([g(9, false), g(8), g(7)], FRI).streak, 2); // today only without goal: still from yesterday
  assert.equal(getWeekStats([g(9), g(8), g(6)], FRI).streak, 2); // gap on the 7th breaks it
  assert.equal(getWeekStats([g(7), g(6)], FRI).streak, 0); // yesterday missing: broken
  assert.equal(getWeekStats([g(9, false), g(8, false), g(7, false)], FRI).streak, 0); // no goalReached
  assert.equal(getWeekStats([g(9), g(8), g(7), g(6), g(5), g(4), g(3)], FRI).streak, 7); // runs back across the week boundary
  assert.equal(getWeekStats([entry(at(2026, 10, 9, 0, 1), 25, true), entry(at(2026, 10, 8, 23, 59), 25, true)], FRI).streak, 2); // midnight
  assert.equal(formatStreak(getWeekStats([g(8)], FRI).streak), '1 day');
});

test('goal text shows the real count above the goal', () => {
  const t = getTodayStats(many(5, (i) => at(2026, 10, 9, 8, i)), FRI, 4);
  assert.equal(`${t.sessions}/${t.goal}`, '5/4');
  assert.equal(`${getTodayStats([], FRI, 4).sessions}/${getTodayStats([], FRI, 4).goal}`, '0/4');
});

test('old, corrupt and incomplete entries are ignored without throwing', () => {
  const day = 24 * 3600 * 1000;
  const good = entry(at(2026, 10, 9, 9), 25, true);
  const junk = [
    entry(FRI - 100 * day, 25, true), // older than 84 days
    null, undefined, 42, 'x', {}, [],
    { endedAt: 'nope', minutes: 25, goalReached: true },
    { endedAt: NaN, minutes: 25, goalReached: true },
    { endedAt: at(2026, 10, 9, 10), minutes: undefined, goalReached: true },
    { endedAt: at(2026, 10, 9, 10), minutes: -5, goalReached: true },
    { endedAt: at(2026, 10, 9, 10), minutes: NaN, goalReached: true },
    { endedAt: at(2026, 10, 9, 10), minutes: 25, goalReached: 'yes' },
    { minutes: 25, goalReached: true },
  ] as unknown as ReportEntry[];
  const all = [good, ...junk];
  assert.deepEqual(getTodayStats(all, FRI, 4), { minutes: 25, sessions: 1, goal: 4 });
  const w = getWeekStats(all, FRI);
  assert.equal(w.totalMinutes, 25);
  assert.equal(w.days[4].sessions, 1);
  assert.equal(w.streak, 1);
  assert.doesNotThrow(() => getWeekStats(null as unknown as ReportEntry[], FRI));
});

test('startOfLocalDay is local midnight', () => {
  const d = new Date(startOfLocalDay(at(2026, 10, 9, 23, 59)));
  assert.deepEqual([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds()], [2026, 9, 9, 0, 0, 0, 0]);
});

test('DST change (America/Los_Angeles: 1 Nov 2026 is 25h long) keeps days and streak intact', () => {
  const g = (d: Date) => entry(d.getTime(), 25, true);
  const sat = new Date(2026, 9, 31, 12), sun = new Date(2026, 10, 1, 12), mon = new Date(2026, 10, 2, 12);
  const w = getWeekStats([g(sat), g(sun), g(mon)], mon.getTime());
  assert.equal(w.streak, 3);
  assert.equal(w.days[0].sessions, 1);
  assert.equal(new Date(w.days[1].date).getHours(), 0);
});
