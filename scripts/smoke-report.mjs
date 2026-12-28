// Smoke test for the Report screen: for each seed scenario, launch the BUILT app
// (run `npm run build` first) with a temporary userData folder, open Report via the
// chart button, screenshot both tabs into test-artifacts/ and assert texts/values.
//   npm run test:smoke [-- scenario ...]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCENARIOS, buildScenario } from './seed-sessions.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'test-artifacts');
fs.mkdirSync(out, { recursive: true });
if (!fs.existsSync(path.join(root, 'dist/index.html'))) { console.error('dist/ is missing: run `npm run build` first'); process.exit(2); }
const electron = path.join(root, 'node_modules/.bin/electron');
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SCENARIOS);
let failed = 0;
for (const name of names) {
  const ud = fs.mkdtempSync(path.join(os.tmpdir(), `bf-smoke-${name}-`));
  const GOAL = 4, now = Date.now();
  const { raw, entries } = buildScenario(name, now, GOAL);
  fs.writeFileSync(path.join(ud, 'settings.json'), JSON.stringify({ sessionGoal: GOAL }));
  fs.writeFileSync(path.join(ud, 'sessions.json'), raw);
  const entriesFile = path.join(ud, 'expected-entries.json.txt');
  fs.writeFileSync(entriesFile, JSON.stringify(entries));
  const run = spawnSync(electron, [path.join(root, 'scripts/smoke-report-app.cjs')], {
    env: { ...process.env, SCENARIO: name, UD: ud, OUT: out, ROOT: root, GOAL: String(GOAL), NOW: String(now), ENTRIES_FILE: entriesFile, VITE_DEV_SERVER_URL: '' }, encoding: 'utf8', timeout: 90000,
  });
  const line = (run.stdout || '').split('\n').find((l) => l.startsWith('RESULT '));
  const result = line ? JSON.parse(line.slice(7)) : { failures: [`no result (exit ${run.status}) ${(run.stderr || '').slice(-300)}`] };
  fs.rmSync(ud, { recursive: true, force: true });
  if (result.failures.length) { failed++; console.log(`FAIL ${name}\n  - ${result.failures.join('\n  - ')}`); }
  else console.log(`ok   ${name.padEnd(14)} today ${result.today.join(' | ')}  week ${result.week[0]} / ${result.week[1]}  blocks ${result.week[2].join(',')}`);
}
console.log(failed ? `\n${failed} scenario(s) failed` : `\nAll ${names.length} scenarios passed. Screenshots: test-artifacts/`);
process.exit(failed ? 1 : 0);
