// Result screens of "reset report": success auto-returns once and ignores input,
// error only goes back on B. Fake timers, no real waiting. Run: npm run test:unit
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SUCCESS_MS, createMessageController, type KeyInput, type Timers } from '../src/app/resetFlow.ts';

function fakeTimers() {
  let now = 0; let nextId = 1;
  const pending = new Map<number, { at: number; fn: () => void }>();
  const timers: Timers = {
    setTimeout: (fn, ms) => { const id = nextId++; pending.set(id, { at: now + ms, fn }); return id; },
    clearTimeout: (id) => { pending.delete(id as number); },
  };
  const advance = (ms: number) => {
    now += ms;
    for (const [id, t] of [...pending]) if (t.at <= now) { pending.delete(id); t.fn(); }
  };
  return { timers, advance, count: () => pending.size };
}

const press = (key: string, extra: Partial<KeyInput> = {}): KeyInput => ({ key, ...extra });

test('success: auto-returns after 1.2 s, exactly once', () => {
  const t = fakeTimers(); let done = 0;
  const c = createMessageController('success', () => done++, t.timers);
  c.start();
  t.advance(SUCCESS_MS - 1); assert.equal(done, 0);
  t.advance(1); assert.equal(done, 1);
  t.advance(10_000); assert.equal(done, 1);
  c.start(); t.advance(10_000); assert.equal(done, 1); // a second start cannot re-arm it
  assert.equal(SUCCESS_MS, 1200);
});

test('success: every key and click is ignored during the 1.2 s (B, Esc, Enter, arrows, R, letters)', () => {
  const t = fakeTimers(); let done = 0;
  const c = createMessageController('success', () => done++, t.timers);
  c.start();
  for (const k of ['b', 'B', 'Escape', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'r', 'x', ' ']) assert.equal(c.key(press(k)), false, k);
  assert.equal(c.click(), false);
  t.advance(SUCCESS_MS - 1);
  assert.equal(done, 0); // nothing skipped the wait
  t.advance(1);
  assert.equal(done, 1);
});

test('success: unmounting clears the timer, so it can never fire (or fire twice)', () => {
  const t = fakeTimers(); let done = 0;
  const c = createMessageController('success', () => done++, t.timers);
  c.start();
  assert.equal(t.count(), 1);
  c.stop();
  assert.equal(t.count(), 0);
  t.advance(60_000);
  assert.equal(done, 0);
  c.start(); t.advance(60_000); // even a late start after stop does nothing
  assert.equal(done, 0);
  // StrictMode: mount, unmount, mount again with a fresh controller -> still exactly one return
  const a = createMessageController('success', () => done++, t.timers);
  a.start(); a.stop();
  const b = createMessageController('success', () => done++, t.timers);
  b.start(); t.advance(SUCCESS_MS * 3);
  assert.equal(done, 1);
});

test('error: no timer; B / Esc go back once; Enter, arrows and other keys do nothing', () => {
  const t = fakeTimers(); let done = 0;
  const c = createMessageController('error', () => done++, t.timers);
  c.start();
  assert.equal(t.count(), 0); // never auto-returns
  t.advance(60_000); assert.equal(done, 0);
  for (const k of ['Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'r', 'x', ' ']) assert.equal(c.key(press(k)), false, k);
  assert.equal(done, 0);
  assert.equal(c.key(press('b', { repeat: true })), false); // key repeat ignored
  assert.equal(c.key(press('b', { metaKey: true })), false);
  assert.equal(c.key(press('b', { ctrlKey: true })), false);
  assert.equal(c.key(press('b', { altKey: true })), false);
  assert.equal(done, 0);
  assert.equal(c.key(press('b')), true);
  assert.equal(done, 1);
  assert.equal(c.key(press('Escape')), false); // already left
  assert.equal(c.click(), false);
  assert.equal(done, 1);
});

test('error: the footer click goes back once; Escape and capital B work too', () => {
  let done = 0;
  const c = createMessageController('error', () => done++, fakeTimers().timers);
  assert.equal(c.click(), true);
  assert.equal(c.click(), false);
  assert.equal(done, 1);
  const d = createMessageController('error', () => done++, fakeTimers().timers);
  assert.equal(d.key(press('Escape')), true);
  const e = createMessageController('error', () => done++, fakeTimers().timers);
  assert.equal(e.key(press('B')), true);
  assert.equal(done, 3);
});

test('error: stop() (unmount) prevents a later return', () => {
  let done = 0;
  const c = createMessageController('error', () => done++, fakeTimers().timers);
  c.stop();
  assert.equal(c.key(press('b')), false);
  assert.equal(c.click(), false);
  assert.equal(done, 0);
});
