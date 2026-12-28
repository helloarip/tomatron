// Dev-only helper (not part of the packaged app: electron-builder packs only dist/ and electron/).
//   npm run seed:sessions -- <scenario>      write sessions.json for a scenario
//   npm run seed:sessions -- restore         put the original file back
//   npm run seed:sessions -- list
// Quit Tomatron first: the app keeps the log in memory and would overwrite the seed.
// BF_USERDATA=<dir> overrides the target folder (used by the smoke test).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const MIN = 60_000;
const DAY_START = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const addDays = (ts, n) => { const d = new Date(ts); d.setDate(d.getDate() + n); return d.getTime(); };
const e = (endedAt, minutes = 25, goalReached = false) => ({ endedAt, minutes, goalReached });

// n sessions spread over today so far (always today, never in the future).
function todaySessions(now, n, goalFrom = Infinity, minutes = 25) {
  const start = DAY_START(new Date(now));
  return Array.from({ length: n }, (_, i) => e(Math.floor(start + ((now - start) * (i + 1)) / (n + 1)), minutes, i + 1 >= goalFrom));
}
// n sessions on the day `back` days ago, from 09:00 every 20 minutes.
function daySessions(now, back, n, goalFrom = Infinity, minutes = 25) {
  const day = addDays(DAY_START(new Date(now)), -back);
  return Array.from({ length: n }, (_, i) => e(day + 9 * 60 * MIN + i * 20 * MIN, minutes, i + 1 >= goalFrom));
}

export const SCENARIOS = {
  empty: { text: 'no sessions', build: () => [] },
  'today-light': { text: '3 sessions today, 25 min each, goal not reached (1h 15m, 3/N)', build: (now) => todaySessions(now, 3) },
  'today-goal': { text: 'N sessions today (N = your session goal), last one reached the goal', build: (now, goal) => todaySessions(now, goal, goal) },
  'week-mixed': {
    text: 'Mon 1, Tue 2, Wed 12, Thu 1, today 2 (before Thursday: today gets 12 so the chart still has an overflow day); later days empty',
    build(now) {
      const dow = (new Date(now).getDay() + 6) % 7; // Mon = 0
      const past = [1, 2, 12, 1, 3, 2];
      const out = [];
      for (let i = 0; i < dow; i++) out.push(...daySessions(now, dow - i, past[i]));
      out.push(...todaySessions(now, dow >= 3 ? 2 : 12));
      return out;
    },
  },
  'week-overflow': { text: 'today exactly 10 sessions (no "+N"), yesterday 11 ("+1")', build: (now) => [...daySessions(now, 1, 11), ...todaySessions(now, 10)] },
  'streak-3': { text: 'goal reached today, yesterday and the day before (streak 3 days)', build: (now) => [0, 1, 2].flatMap((b) => (b === 0 ? todaySessions(now, 2, 2) : daySessions(now, b, 2, 2))) },
  'streak-broken': {
    text: 'goal reached 3 days ago and yesterday; 2 days ago only a session without the goal; nothing today (streak 1 day)',
    build: (now) => [...daySessions(now, 3, 2, 2), ...daySessions(now, 2, 1), ...daySessions(now, 1, 2, 2)],
  },
  midnight: {
    text: 'a session at 23:50 yesterday and one at 00:10 today (00:10 is clamped to before "now" if it is earlier than that)',
    build(now) {
      const start = DAY_START(new Date(now));
      return [e(start - 10 * MIN), e(Math.min(start + 10 * MIN, start + Math.floor((now - start) / 2)))];
    },
  },
  'old-data': { text: '4 entries 100-130 days old (ignored) + 3 sessions today', build: (now) => [...[100, 110, 120, 130].map((b) => e(now - b * 24 * 60 * MIN, 25, true)), ...todaySessions(now, 3)] },
  stress: {
    text: 'wide values: 99 sessions today (41h 15m, 99/N), 10-day goal streak, 12 sessions yesterday',
    build: (now) => [...todaySessions(now, 99, 1), ...daySessions(now, 1, 12, 1), ...[2, 3, 4, 5, 6, 7, 8, 9].flatMap((b) => daySessions(now, b, 2, 2))],
  },
  corrupt: { text: 'invalid JSON (the app should move it to sessions.corrupt.json and show an empty report)', raw: '{ this is not json ]' },
};

export function buildScenario(name, now = Date.now(), goal = 4) {
  const s = SCENARIOS[name];
  if (!s) throw new Error(`unknown scenario "${name}"`);
  if (s.raw !== undefined) return { raw: s.raw, entries: [] };
  const entries = s.build(now, goal).sort((a, b) => a.endedAt - b.endedAt);
  return { raw: JSON.stringify(entries, null, 2), entries };
}

function userDataDir() {
  if (process.env.BF_USERDATA) return process.env.BF_USERDATA;
  // electron/main.cjs: path.join(app.getPath('appData'), 'Tomatron')
  return path.join(os.homedir(), 'Library', 'Application Support', 'Tomatron');
}

function goalFromSettings(dir) {
  try {
    const g = JSON.parse(fs.readFileSync(path.join(dir, 'settings.json'), 'utf8')).sessionGoal;
    if (Number.isInteger(g) && g >= 1) return g;
  } catch { /* no settings yet: default below */ }
  return 2; // default in src/app/settings.ts
}

function appRunning() {
  try { return execSync('pgrep -f "Tomatron"', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim().length > 0; } catch { return false; }
}

function main(args) {
  const [cmd] = args;
  const dir = userDataDir();
  const file = path.join(dir, 'sessions.json');
  const backup = path.join(dir, 'sessions.backup.json');
  const none = path.join(dir, 'sessions.backup.none'); // marker: there was no sessions.json before seeding

  if (!cmd || cmd === 'list' || cmd === '--help') {
    console.log('Scenarios:\n' + Object.entries(SCENARIOS).map(([k, v]) => `  ${k.padEnd(14)} ${v.text}`).join('\n') + '\n  restore        put the original sessions.json back');
    return;
  }
  if (appRunning()) console.warn('! Tomatron seems to be running. Quit it first, or it will keep (and later overwrite) its in-memory log.');

  if (cmd === 'restore') {
    if (fs.existsSync(backup)) { fs.copyFileSync(backup, file); fs.unlinkSync(backup); console.log(`Restored ${file} from sessions.backup.json`); }
    else if (fs.existsSync(none)) { fs.rmSync(file, { force: true }); fs.unlinkSync(none); console.log('There was no sessions.json before seeding: removed the seeded one'); }
    else console.log('Nothing to restore (no backup found).');
    return;
  }
  if (!SCENARIOS[cmd]) { console.error(`Unknown scenario "${cmd}". Run: npm run seed:sessions -- list`); process.exit(1); }

  fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(backup) && !fs.existsSync(none)) {
    if (fs.existsSync(file)) { fs.copyFileSync(file, backup); console.log('Backed up the current file to sessions.backup.json'); }
    else fs.writeFileSync(none, '');
  } else console.log('Keeping the existing backup (not overwritten).');

  const goal = goalFromSettings(dir);
  const { raw, entries } = buildScenario(cmd, Date.now(), goal);
  fs.writeFileSync(file, raw);
  console.log(`Wrote ${file}\n  scenario: ${cmd} - ${SCENARIOS[cmd].text}\n  entries: ${entries.length}${cmd === 'corrupt' ? ' (invalid file on purpose)' : ''}, session goal in settings: ${goal}`);
  if (entries.length) {
    const days = new Map();
    for (const x of entries) { const k = new Date(x.endedAt).toDateString(); days.set(k, (days.get(k) ?? 0) + 1); }
    console.log('  per day: ' + [...days].map(([k, n]) => `${k.slice(0, 10)}=${n}`).join(', '));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
