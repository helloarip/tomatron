// Backend tests for "reset report": the session log's clear() (electron/sessionLog.cjs).
// Real files in a temp folder; fs failures are simulated by patching fs for one call.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { createRequire } from 'node:module';

const { createSessionLog } = createRequire(import.meta.url)('../electron/sessionLog.cjs');
const NOW = new Date(2026, 9, 9, 15).getTime();
const entry = (h: number) => ({ endedAt: new Date(2026, 9, 9, h).getTime(), minutes: 25, goalReached: false });
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'bf-clear-'));
const make = (dir: string, sleep = async () => {}) => createSessionLog(() => dir, () => NOW, sleep);
const read = (dir: string, name: string) => fs.readFileSync(path.join(dir, name), 'utf8');

test('clear empties the file, the memory, and removes sessions.corrupt.json; settings.json is untouched', async () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'settings.json'), '{"sessionGoal":3}');
  fs.writeFileSync(path.join(dir, 'sessions.corrupt.json'), 'garbage');
  const log = make(dir);
  log.append(entry(9)); log.append(entry(10));
  assert.equal(log.list().length, 2);
  assert.deepEqual(await log.clear(), { ok: true });
  assert.deepEqual(JSON.parse(read(dir, 'sessions.json')), []);
  assert.deepEqual(log.list(), []);
  assert.equal(fs.existsSync(path.join(dir, 'sessions.corrupt.json')), false);
  assert.equal(read(dir, 'settings.json'), '{"sessionGoal":3}');
  assert.equal(fs.existsSync(path.join(dir, 'sessions.json.tmp')), false);
  // old entries can never come back on the next log
  log.append(entry(11));
  assert.deepEqual(JSON.parse(read(dir, 'sessions.json')), [entry(11)]);
});

test('missing file and missing folder are success', async () => {
  const dir = tmp();
  assert.deepEqual(await make(dir).clear(), { ok: true });
  assert.deepEqual(JSON.parse(read(dir, 'sessions.json')), []);
  const gone = path.join(tmp(), 'nope', 'deeper');
  assert.deepEqual(await make(gone).clear(), { ok: true });
});

test('clear before anything was loaded does not resurrect old entries (file on disk is replaced)', async () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'sessions.json'), JSON.stringify([entry(8)]));
  const log = make(dir); // nothing loaded yet
  assert.deepEqual(await log.clear(), { ok: true });
  log.append(entry(12));
  assert.deepEqual(JSON.parse(read(dir, 'sessions.json')), [entry(12)]);
});

test('a locked file is retried once after 200 ms and then succeeds', async () => {
  const dir = tmp();
  const sleeps: number[] = [];
  const log = make(dir, async (ms: number) => { sleeps.push(ms); });
  log.append(entry(9));
  const real = fs.renameSync; let calls = 0;
  fs.renameSync = ((...a: Parameters<typeof real>) => { if (calls++ === 0) throw Object.assign(new Error('busy'), { code: 'EBUSY' }); return real(...a); }) as typeof real;
  try { assert.deepEqual(await log.clear(), { ok: true }); } finally { fs.renameSync = real; }
  assert.deepEqual(sleeps, [200]);
  assert.deepEqual(log.list(), []);
});

test('still failing after the retry: { ok: false }, memory and file unchanged, never throws', async () => {
  for (const code of ['EBUSY', 'EPERM', 'EACCES', 'EAGAIN']) {
    const dir = tmp();
    const sleeps: number[] = [];
    const log = make(dir, async (ms: number) => { sleeps.push(ms); });
    log.append(entry(9));
    const before = read(dir, 'sessions.json');
    const real = fs.renameSync;
    fs.renameSync = (() => { throw Object.assign(new Error(`locked ${code}`), { code }); }) as typeof real;
    let result;
    try { result = await log.clear(); } finally { fs.renameSync = real; }
    assert.equal(result.ok, false);
    assert.match(result.error, new RegExp(code));
    assert.deepEqual(sleeps, [200]); // exactly one retry
    assert.equal(log.list().length, 1); // memory kept
    assert.equal(read(dir, 'sessions.json'), before); // file kept
    assert.equal(fs.existsSync(path.join(dir, 'sessions.json.tmp')), false); // temp cleaned up
  }
});

test('a non-retryable error fails at once without a retry', async () => {
  const dir = tmp();
  const sleeps: number[] = [];
  const log = make(dir, async (ms: number) => { sleeps.push(ms); });
  log.append(entry(9));
  const real = fs.renameSync;
  fs.renameSync = (() => { throw Object.assign(new Error('disk full'), { code: 'ENOSPC' }); }) as typeof real;
  let result;
  try { result = await log.clear(); } finally { fs.renameSync = real; }
  assert.equal(result.ok, false);
  assert.deepEqual(sleeps, []);
  assert.equal(log.list().length, 1);
});

test('a session logged while clear() waits to retry is kept and not interleaved', async () => {
  const dir = tmp();
  let release: () => void = () => {};
  const log = make(dir, () => new Promise<void>((resolve) => { release = resolve; }));
  log.append(entry(9));
  const real = fs.renameSync; let calls = 0;
  fs.renameSync = ((...a: Parameters<typeof real>) => { if (calls++ === 0) throw Object.assign(new Error('busy'), { code: 'EBUSY' }); return real(...a); }) as typeof real;
  let pending: Promise<unknown>;
  try {
    pending = log.clear();
    log.append(entry(14)); // arrives during the 200 ms wait
    assert.equal(fs.readFileSync(path.join(dir, 'sessions.json'), 'utf8').includes('endedAt'), true); // nothing written yet
    release();
    assert.deepEqual(await pending, { ok: true });
  } finally { fs.renameSync = real; }
  assert.deepEqual(log.list(), [entry(14)]);
  assert.deepEqual(JSON.parse(read(dir, 'sessions.json')), [entry(14)]);
});

test('two clears at once share one run', async () => {
  const log = make(tmp());
  const a = log.clear(); const b = log.clear();
  assert.equal(a, b);
  assert.deepEqual(await a, { ok: true });
});
