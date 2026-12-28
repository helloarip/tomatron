// When the ambient sound plays (src/app/audio.ts).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isAudible } from '../src/app/audio.ts';

const on = { muted: false, volume: 0.6, sound: 'lofi' } as const;

test('ambient sound plays only while a focus session is running', () => {
  assert.equal(isAudible({ phase: 'focus', running: true }, on), true);
  assert.equal(isAudible({ phase: 'focus', running: false }, on), false);
  assert.equal(isAudible({ phase: 'break', running: true }, on), false);
  assert.equal(isAudible({ phase: 'break', running: false }, on), false);
  assert.equal(isAudible({ phase: 'idle', running: false }, on), false);
  assert.equal(isAudible({ phase: 'goalReached', running: false }, on), false);
});

test('mute, zero volume and channel off silence a focus session', () => {
  const focus = { phase: 'focus', running: true } as const;
  assert.equal(isAudible(focus, { ...on, muted: true }), false);
  assert.equal(isAudible(focus, { ...on, volume: 0 }), false);
  assert.equal(isAudible(focus, { ...on, sound: 'off' }), false);
});
