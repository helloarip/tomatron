// Sleep catch-up: the timer reducer works on absolute timestamps, so a tick that
// arrives late must land in the right phase and log the REAL end time. No real
// clock, no real sleeping: every timestamp is passed in. Run: npm run test:unit
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getTodayStats, getWeekStats } from '../src/app/report.ts';
import { createEventLogger, initialTimerState, timerReducer, type TimerConfig, type TimerState } from '../src/app/timerReducer.ts';
import type { SessionEntry } from '../src/app/settings.ts';

const MIN = 60_000;
const at = (d: number, h: number, m = 0) => new Date(2026, 9, d, h, m).getTime(); // local time, October 2026

// 25 min focus, 20 min break (long enough that case 1 stops inside the break), goal 4.
const config: TimerConfig = { focusMs: 25 * MIN, breakMs: 20 * MIN, workMinutes: 25, sessionGoal: 4 };

const start = (now: number, state = initialTimerState(config)) => timerReducer(state, { type: 'startPause', now, config });
const tick = (state: TimerState, now: number) => timerReducer(state, { type: 'tick', now, config });

// What the hook does with each state: feed its event to the logger.
function harness() {
  const logged: SessionEntry[] = [];
  const logEvent = createEventLogger((entry) => logged.push(entry));
  const events: string[] = [];
  let seen = 0;
  const deliver = (state: TimerState) => {
    if (state.event && state.event.id !== seen) { seen = state.event.id; events.push(state.event.type); }
    logEvent(state.event);
  };
  return { logged, events, deliver };
}

test('1. 25 min focus from 23:50, next tick at 00:30: one focusEnd, one entry at the planned end (00:15)', () => {
  const h = harness();
  let s = start(at(9, 23, 50));
  assert.equal(s.endAt, at(10, 0, 15));
  s = tick(s, at(10, 0, 30)); // the machine slept in between
  h.deliver(s);
  assert.deepEqual(h.events, ['focusEnd']);
  assert.equal(s.phase, 'break');
  assert.equal(s.endAt, at(10, 0, 35)); // break runs from the planned end, not from wake-up
  assert.deepEqual(h.logged, [{ endedAt: at(10, 0, 15), minutes: 25, goalReached: false }]);
  assert.notEqual(h.logged[0].endedAt, at(10, 0, 30)); // not the wake-up time
  // ...and it lands on the correct local day: Saturday 10 Oct, not Friday 9 Oct.
  assert.equal(getTodayStats(h.logged, at(10, 0, 30), 4).sessions, 1);
  assert.equal(getTodayStats(h.logged, at(9, 23, 55), 4).sessions, 0);
  assert.deepEqual(getWeekStats(h.logged, at(10, 0, 30)).days.map((d) => d.sessions), [0, 0, 0, 0, 0, 1, 0]);
  // later ticks change nothing and log nothing
  for (const now of [at(10, 0, 31), at(10, 0, 34)]) { s = tick(s, now); h.deliver(s); }
  assert.equal(h.logged.length, 1);
  assert.deepEqual(h.events, ['focusEnd']);
});

test('2. asleep across focus end AND break end: only the focus session is logged, nothing twice', () => {
  const h = harness();
  let s = start(at(9, 23, 50)); // focus ends 00:15, break ends 00:35
  s = tick(s, at(10, 3, 0)); // woke at 03:00: two boundaries in one jump
  h.deliver(s);
  assert.equal(s.phase, 'idle');
  assert.equal(s.session, 2);
  assert.equal(s.running, false);
  assert.equal(s.remainingMs, config.focusMs);
  // Both boundaries were applied (event id 0 -> 2). The state keeps only the last
  // transition, so the OS announcement is one "breakEnd"; the focusEnd is folded into it.
  assert.equal(s.event?.id, 2);
  assert.deepEqual(h.events, ['breakEnd']);
  assert.deepEqual(h.logged, [{ endedAt: at(10, 0, 15), minutes: 25, goalReached: false }]); // focus only, break not logged
  for (const now of [at(10, 3, 1), at(10, 4, 0), at(10, 9, 0)]) { s = tick(s, now); h.deliver(s); }
  assert.equal(h.logged.length, 1);
  assert.equal(h.events.length, 1);
});

test('2b. asleep past the end of the LAST session of the goal: goalReached, logged once with goalReached = true', () => {
  const h = harness();
  let s: TimerState = { ...start(at(9, 22, 0)), session: 4, completedMinutes: [25, 25, 25] };
  s = tick(s, at(10, 8, 0));
  h.deliver(s);
  assert.equal(s.phase, 'goalReached');
  assert.deepEqual(h.events, ['goalReached']);
  assert.deepEqual(h.logged, [{ endedAt: at(9, 22, 25), minutes: 25, goalReached: true }]);
  s = tick(s, at(10, 9, 0)); h.deliver(s);
  assert.equal(h.logged.length, 1);
});

test('3. waking up mid-session: no event, remaining time from timestamps, nothing logged', () => {
  const h = harness();
  const begun = start(at(9, 23, 50));
  const s = tick(begun, at(10, 0, 0)); // 10 min in
  h.deliver(s);
  assert.equal(s, begun); // untouched
  assert.equal(s.phase, 'focus');
  assert.equal(s.running, true);
  assert.equal((s.endAt as number) - at(10, 0, 0), 15 * MIN);
  assert.equal(s.event, null);
  assert.deepEqual(h.events, []);
  assert.deepEqual(h.logged, []);
  // one millisecond before the end is still running; the end itself fires
  assert.equal(tick(s, at(10, 0, 15) - 1).event, null);
  assert.equal(tick(s, at(10, 0, 15)).event?.type, 'focusEnd');
});

test('4. the same event delivered twice (re-render / StrictMode) logs once; the next event logs again', () => {
  const h = harness();
  let s = start(at(9, 9, 0));
  s = tick(s, at(9, 9, 26));
  h.deliver(s); h.deliver(s); h.deliver({ ...s }); // same event id, different state objects
  assert.equal(h.logged.length, 1);
  // break ends, next focus runs and ends: a new event id is logged normally
  s = tick(s, at(9, 9, 50)); h.deliver(s);
  assert.equal(h.logged.length, 1); // breakEnd carries no session
  s = start(at(9, 10, 0), s);
  s = tick(s, at(9, 10, 25)); h.deliver(s); h.deliver(s);
  assert.deepEqual(h.logged.map((e) => e.endedAt), [at(9, 9, 25), at(9, 10, 25)]);
  // a null event and an event without `finished` are harmless
  const log = createEventLogger(() => assert.fail('must not log'));
  log(null);
  log({ type: 'breakEnd', id: 1 });
  log({ type: 'breakEnd', id: 1 });
});

test('5. paused across a long gap: no event, no log; resuming continues from the remaining time', () => {
  const h = harness();
  let s = start(at(9, 23, 50));
  s = timerReducer(s, { type: 'startPause', now: at(9, 23, 55), config }); // pause with 20 min left
  assert.equal(s.running, false);
  assert.equal(s.remainingMs, 20 * MIN);
  for (const now of [at(10, 1, 0), at(10, 9, 0), at(12, 9, 0)]) {
    const after = tick(s, now);
    h.deliver(after);
    assert.equal(after, s);
    assert.equal(after.event, null);
  }
  assert.deepEqual(h.events, []);
  assert.deepEqual(h.logged, []);
  // resume 2 days later: 20 minutes still to go, and only then does it finish
  const resumed = timerReducer(s, { type: 'startPause', now: at(12, 9, 0), config });
  assert.equal(resumed.endAt, at(12, 9, 20));
  assert.equal(tick(resumed, at(12, 9, 19)).event, null);
  const done = tick(resumed, at(12, 9, 21)); h.deliver(done);
  assert.deepEqual(h.logged, [{ endedAt: at(12, 9, 20), minutes: 25, goalReached: false }]);
});
