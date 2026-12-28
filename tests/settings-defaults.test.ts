// Main-process settings defaults and settings.json parsing (electron/settingsStore.cjs).
// Run: npm run test:unit
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
  const saved = { workMinutes: 60, breakMinutes: 15, sessionGoal: 10, volume: 0.4, petType: 'cat', petStyle: 'dots', theme: 'purple', sound: 'rain', muted: true };
  const { settings, needsRewrite } = resolveSettings(JSON.stringify(saved));
  assert.deepEqual(settings, saved);
  assert.equal(needsRewrite, false);
});

test('settings.json missing only the sound key -> sound lofi, other saved values unchanged', () => {
  const saved = { workMinutes: 90, breakMinutes: 30, sessionGoal: 7, volume: 0.2, petType: 'cat', petStyle: 'pixel', theme: 'green', muted: true };
  const { settings, needsRewrite } = resolveSettings(JSON.stringify(saved));
  assert.deepEqual(settings, { ...saved, sound: 'lofi' });
  assert.equal(needsRewrite, false);
});

test('pet style: missing (saved by 1.0.0) or invalid -> pixel', () => {
  assert.equal(resolveSettings(JSON.stringify({ petType: 'cat' })).settings.petStyle, 'pixel');
  assert.equal(resolveSettings(JSON.stringify({ petStyle: 'oil paint' })).settings.petStyle, 'pixel');
});

test('theme: missing (saved by 1.0.0) or invalid -> green; every theme has its colours', () => {
  assert.equal(resolveSettings(JSON.stringify({ petType: 'cat' })).settings.theme, 'green');
  assert.equal(resolveSettings(JSON.stringify({ theme: 'plaid' })).settings.theme, 'green');
  const css = readFileSync(new URL('../src/styles/themes.css', import.meta.url), 'utf8');
  for (const theme of ['blue', 'yellow', 'orange', 'purple']) {
    assert.equal(resolveSettings(JSON.stringify({ theme })).settings.theme, theme);
    assert.ok(css.includes(`[data-theme="${theme}"] {`), theme);
  }
});
