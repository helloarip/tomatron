// Data migration into the "Tomatron" userData folder (electron/dataMigration.cjs).
// Everything happens in scratch folders under the OS temp dir; the real
// ~/Library/Application Support folders are never touched. Run: npm run test:unit
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { createRequire } from 'node:module';

const { migrateLegacyData, LEGACY_FOLDERS } = createRequire(import.meta.url)('../electron/dataMigration.cjs');
const { createSessionLog } = createRequire(import.meta.url)('../electron/sessionLog.cjs');

const SETTINGS = JSON.stringify({ workMinutes: 60, sessionGoal: 3, petType: 'cat' });
const entry = (endedAt: number) => ({ endedAt, minutes: 25, goalReached: false });
const SESSIONS = (now: number) => JSON.stringify([entry(now - 3600_000), entry(now - 7200_000)]);

function scratch() {
  const appData = fs.mkdtempSync(path.join(os.tmpdir(), 'tomatron-mig-'));
  return { appData, userData: path.join(appData, 'Tomatron'), old: (folder = 'Better Focus') => path.join(appData, folder) };
}
const put = (dir: string, name: string, content: string) => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, name), content); };
// A snapshot of a folder (names + contents + mtimes) to prove it was not modified.
const snapshot = (dir: string) => fs.existsSync(dir) ? fs.readdirSync(dir).sort().map((n) => `${n}:${fs.readFileSync(path.join(dir, n), 'utf8')}:${fs.statSync(path.join(dir, n)).mtimeMs}`) : null;
const names = (dir: string) => (fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []);

test('empty new folder + old folder with all three files: all copied, byte for byte', () => {
  const s = scratch(); const now = Date.now();
  put(s.old(), 'settings.json', SETTINGS); put(s.old(), 'sessions.json', SESSIONS(now)); put(s.old(), 'pets.json', '{"owned":["cat"]}');
  const r = migrateLegacyData(s);
  assert.deepEqual(r.copied.sort(), ['pets.json', 'sessions.json', 'settings.json']);
  assert.equal(fs.readFileSync(path.join(s.userData, 'settings.json'), 'utf8'), SETTINGS);
  assert.equal(fs.readFileSync(path.join(s.userData, 'sessions.json'), 'utf8'), SESSIONS(now));
  assert.equal(fs.readFileSync(path.join(s.userData, 'pets.json'), 'utf8'), '{"owned":["cat"]}');
  assert.deepEqual(names(s.userData), ['pets.json', 'sessions.json', 'settings.json']); // no temp files left
});

test('the old folder is left completely untouched', () => {
  const s = scratch();
  put(s.old(), 'settings.json', SETTINGS); put(s.old(), 'sessions.json', SESSIONS(Date.now())); put(s.old(), 'extra.txt', 'keep me');
  const before = snapshot(s.old());
  migrateLegacyData(s);
  migrateLegacyData(s); // a second launch changes nothing either
  assert.deepEqual(snapshot(s.old()), before);
});

test('old folder missing (or no folders at all): defaults, no error, nothing created', () => {
  const s = scratch();
  assert.deepEqual(migrateLegacyData(s), { copied: [], skipped: [] });
  assert.equal(fs.existsSync(path.join(s.userData, 'settings.json')), false);
  const nowhere = { appData: path.join(s.appData, 'does', 'not', 'exist'), userData: path.join(s.appData, 'x', 'Tomatron') };
  assert.doesNotThrow(() => migrateLegacyData(nowhere));
});

test('corrupt source files are skipped (settings, sessions, pets); startup does not crash', () => {
  const s = scratch();
  put(s.old(), 'settings.json', '{ not json'); put(s.old(), 'sessions.json', 'garbage'); put(s.old(), 'pets.json', '');
  let r: { copied: string[]; skipped: string[] } | undefined;
  assert.doesNotThrow(() => { r = migrateLegacyData(s); });
  assert.deepEqual(r!.copied, []);
  assert.deepEqual(r!.skipped.sort(), ['pets.json', 'sessions.json', 'settings.json']);
  assert.deepEqual(names(s.userData), []);
  // valid JSON of the wrong shape counts as corrupt too
  const t = scratch();
  put(t.old(), 'settings.json', '[1,2]'); put(t.old(), 'sessions.json', '{"a":1}');
  assert.deepEqual(migrateLegacyData(t).copied, []);
});

test('a corrupt file in the first folder is not replaced by one from an older folder', () => {
  const s = scratch();
  put(s.old('Better Focus'), 'settings.json', 'oops'); put(s.old('Pomodoro Timer'), 'settings.json', SETTINGS);
  assert.deepEqual(migrateLegacyData(s).copied, []);
  assert.equal(fs.existsSync(path.join(s.userData, 'settings.json')), false);
});

test('files that already exist in the new folder are never overwritten', () => {
  const s = scratch();
  put(s.userData, 'settings.json', '{"workMinutes":10}');
  put(s.old(), 'settings.json', SETTINGS); put(s.old(), 'sessions.json', SESSIONS(Date.now()));
  const r = migrateLegacyData(s);
  assert.deepEqual(r.copied, ['sessions.json']); // only the missing one
  assert.equal(fs.readFileSync(path.join(s.userData, 'settings.json'), 'utf8'), '{"workMinutes":10}');
  // even an empty/odd existing file stays as it is
  put(s.userData, 'sessions.json', '');
  migrateLegacyData(s);
  assert.equal(fs.readFileSync(path.join(s.userData, 'sessions.json'), 'utf8'), '');
});

test('order: Better Focus first, then Pomodoro Timer, then the dev folders; per file', () => {
  assert.deepEqual(LEGACY_FOLDERS, ['Better Focus', 'Pomodoro Timer', '@figma/my-make-file', 'Electron']);
  const s = scratch();
  put(s.old('Electron'), 'settings.json', '{"workMinutes":10}');
  put(s.old('@figma/my-make-file'), 'settings.json', '{"workMinutes":90}');
  put(s.old('Pomodoro Timer'), 'settings.json', '{"workMinutes":60}');
  put(s.old('Pomodoro Timer'), 'sessions.json', SESSIONS(Date.now()));
  put(s.old('Better Focus'), 'settings.json', '{"workMinutes":120}'); // newest wins for settings
  migrateLegacyData(s);
  assert.equal(JSON.parse(fs.readFileSync(path.join(s.userData, 'settings.json'), 'utf8')).workMinutes, 120);
  assert.equal(JSON.parse(fs.readFileSync(path.join(s.userData, 'sessions.json'), 'utf8')).length, 2); // sessions from the older folder that has them
  const t = scratch();
  put(t.old('Electron'), 'settings.json', '{"workMinutes":10}');
  migrateLegacyData(t);
  assert.equal(JSON.parse(fs.readFileSync(path.join(t.userData, 'settings.json'), 'utf8')).workMinutes, 10);
});

test('sessions.corrupt.json, backups, markers and temp files are never copied', () => {
  const s = scratch();
  for (const n of ['sessions.corrupt.json', 'sessions.backup.json', 'sessions.backup.none', 'settings.json.tmp', 'sessions.json.tmp', 'settings.backup.json']) put(s.old(), n, '[]');
  put(s.old(), 'settings.json', SETTINGS);
  migrateLegacyData(s);
  assert.deepEqual(names(s.userData), ['settings.json']);
});

test('a symlink or a directory in place of a data file is skipped, not followed', () => {
  const s = scratch();
  fs.mkdirSync(s.old(), { recursive: true });
  put(s.appData, 'elsewhere.json', SETTINGS);
  fs.symlinkSync(path.join(s.appData, 'elsewhere.json'), path.join(s.old(), 'settings.json'));
  fs.mkdirSync(path.join(s.old(), 'sessions.json'));
  assert.doesNotThrow(() => migrateLegacyData(s));
  assert.deepEqual(names(s.userData), []);
});

test('after migration: the session log works (retention, atomic write, in-memory log)', () => {
  const s = scratch(); const now = Date.now(); const day = 86400_000;
  const old = [entry(now - 100 * day), entry(now - 2 * day)]; // one older than 84 days, one recent
  put(s.old(), 'sessions.json', JSON.stringify(old));
  migrateLegacyData(s);
  const log = createSessionLog(() => s.userData, () => now);
  assert.equal(log.list().length, 2); // loaded from the migrated file
  assert.equal(log.append(entry(now - 1000)), true);
  const onDisk = JSON.parse(fs.readFileSync(path.join(s.userData, 'sessions.json'), 'utf8'));
  assert.equal(onDisk.length, 2); // the 100-day-old entry was pruned on append; recent + new remain
  assert.deepEqual(onDisk.map((e: { endedAt: number }) => e.endedAt), [now - 2 * day, now - 1000]);
  assert.equal(fs.existsSync(path.join(s.userData, 'sessions.json.tmp')), false); // atomic: temp renamed away
  assert.equal(log.list().length, 2); // in-memory log matches
  assert.deepEqual(snapshot(s.old()) !== null, true);
});

test('after migration: a corrupt migrated file cannot happen, but a corrupt existing one is quarantined by the log, as before', () => {
  const s = scratch();
  put(s.userData, 'sessions.json', 'broken'); // already in the new folder: left alone by the migration
  put(s.old(), 'sessions.json', SESSIONS(Date.now()));
  migrateLegacyData(s);
  const log = createSessionLog(() => s.userData);
  assert.deepEqual(log.list(), []);
  assert.equal(fs.existsSync(path.join(s.userData, 'sessions.corrupt.json')), true);
});
