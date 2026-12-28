// Every pet in electron/pets.json must ship its sprites, and be accepted as a saved setting.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { options } = require('../electron/pets.json') as { options: string[] };
const { resolveSettings } = require('../electron/settingsStore.cjs');
const petsDir = path.join(import.meta.dirname, '../src/assets/pets');

for (const pet of options) {
  test(`${pet}: idle, walk and sleep sprites exist, and the still matches the GIF's size`, () => {
    for (const state of ['idle', 'walk', 'sleep']) {
      const gif = fs.readFileSync(path.join(petsDir, pet, `${state}.gif`));
      const png = fs.readFileSync(path.join(petsDir, pet, `${state}_1.png`));
      assert.equal(gif.toString('latin1', 0, 6), 'GIF89a');
      assert.deepEqual(
        [png.readUInt32BE(16), png.readUInt32BE(20)],
        [gif.readUInt16LE(6), gif.readUInt16LE(8)],
        `${pet}/${state}`,
      );
    }
  });

  test(`${pet}: dots.json has every pose, in even rows of 0-4`, () => {
    const dots = JSON.parse(fs.readFileSync(path.join(petsDir, pet, 'dots.json'), 'utf8'));
    for (const state of ['idle', 'walk', 'sleep']) {
      assert.ok(dots[state].length > 0, state);
      const width = dots[state][0].rows[0].length;
      for (const { ms, rows } of dots[state]) {
        assert.ok(ms > 0);
        assert.ok(rows.length <= 24, 'taller than the space under the clock');
        for (const row of rows) assert.match(row, new RegExp(`^[0-4]{${width}}$`));
      }
    }
  });

  test(`${pet}: a saved choice survives a restart`, () => {
    const { settings, needsRewrite } = resolveSettings(JSON.stringify({ petType: pet, sound: 'rain' }));
    assert.equal(settings.petType, pet);
    assert.equal(needsRewrite, false);
  });
}
