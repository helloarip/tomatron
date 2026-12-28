// Main-process settings defaults and settings.json parsing (electron/settingsStore.cjs).
// Run: npm run test:unit
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRequire } from 'node:module';

const { DEFAULT_SETTINGS, resolveSettings } = createRequire(import.meta.url)('../electron/settingsStore.cjs');

test('default settings: focus 25, break 5, goal 3, sound lofi', () => {
  assert.equal(DEFAULT_SETTINGS.workMinutes, 25);
  assert.equal(DEFAULT_SETTINGS.breakMinutes, 5);
  assert.equal(DEFAULT_SETTINGS.sessionGoal, 3);
  assert.equal(DEFAULT_SETTINGS.sound, 'lofi');
});

test('missing settings.json -> new defaults', () => {
  const { settings, needsRewrite } = resolveSettings(undefined);
  assert.deepEqual(settings, DEFAULT_SETTINGS);
  assert.equal(needsRewrite, false);
});

test('invalid JSON -> new defaults', () => {
  const { settings, needsRewrite } = resolveSettings('{not json');
  assert.deepEqual(settings, DEFAULT_SETTINGS);
  assert.equal(needsRewrite, false);
});

test('settings.json with other values -> unchanged', () => {
  const saved = { workMinutes: 60, breakMinutes: 15, sessionGoal: 10, volume: 0.4, petType: 'cat', sound: 'rain', muted: true };
  const { settings, needsRewrite } = resolveSettings(JSON.stringify(saved));
  assert.deepEqual(settings, saved);
  assert.equal(needsRewrite, false);
});

test('settings.json missing only the sound key -> sound lofi, other saved values unchanged', () => {
  const saved = { workMinutes: 90, breakMinutes: 30, sessionGoal: 7, volume: 0.2, petType: 'cat', muted: true };
  const { settings, needsRewrite } = resolveSettings(JSON.stringify(saved));
  assert.deepEqual(settings, { ...saved, sound: 'lofi' });
  assert.equal(needsRewrite, false);
});
