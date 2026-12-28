// Runs INSIDE Electron (started by scripts/smoke-report.mjs, one process per scenario).
// Uses a temporary userData folder, never the real one. Expected values are computed
// here independently of src/app/report.ts.
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');

const { SCENARIO, UD, OUT, ROOT, GOAL = '4' } = process.env;
const goal = Number(GOAL);
setTimeout(() => { console.log('RESULT ' + JSON.stringify({ failures: ['timeout'] })); process.exit(1); }, 60000);
process.on('unhandledRejection', (e) => { console.log('RESULT ' + JSON.stringify({ failures: ['unhandled: ' + (e && e.message)] })); process.exit(1); });

require(path.join(ROOT, 'electron/main.cjs'));
app.setPath('userData', UD); // after main.cjs, which forces the real folder

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fmt = (m) => (m < 60 ? `${m}m` : m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60}h`);
const key = (d) => new Date(d).toDateString();

app.whenReady().then(async () => {
  // The runner already wrote settings.json and sessions.json into UD (before launch).
  const now = Number(process.env.NOW);
  const entries = JSON.parse(fs.readFileSync(process.env.ENTRIES_FILE, 'utf8'));

  // ---- expected values (independent of report.ts)
  const today = new Date(now);
  const sameDay = (x, d) => key(x.endedAt) === key(d);
  const todayEntries = entries.filter((x) => sameDay(x, today));
  const dow = (today.getDay() + 6) % 7;
  const days = Array.from({ length: 7 }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - dow + i));
  const perDay = days.map((d) => entries.filter((x) => sameDay(x, d)).length);
  const weekMin = days.reduce((t, d) => t + entries.filter((x) => sameDay(x, d)).reduce((a, x) => a + x.minutes, 0), 0);
  const goalDays = new Set(entries.filter((x) => x.goalReached && x.endedAt > now - 84 * 864e5).map((x) => key(x.endedAt)));
  let cursor = new Date(today); if (!goalDays.has(key(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0; while (goalDays.has(key(cursor))) { streak++; cursor.setDate(cursor.getDate() - 1); }
  const exp = {
    focus: fmt(todayEntries.reduce((a, x) => a + x.minutes, 0)),
    sessions: String(todayEntries.length), goal: `${todayEntries.length}/${goal}`,
    total: fmt(weekMin), streak: `${streak} ${streak === 1 ? 'day' : 'days'}`,
  };

  const wc = BrowserWindow.getAllWindows()[0].webContents;
  const ev = (c) => wc.executeJavaScript(c);
  const press = async (k) => { wc.sendInputEvent({ type: 'keyDown', keyCode: k }); wc.sendInputEvent({ type: 'keyUp', keyCode: k }); await sleep(350); };
  const shot = async (n) => fs.writeFileSync(path.join(OUT, `${SCENARIO}-${n}.png`), (await wc.capturePage()).toPNG());
  const failures = [];
  const check = (label, actual, expected) => { if (JSON.stringify(actual) !== JSON.stringify(expected)) failures.push(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`); };

  await sleep(2500);
  const r = await ev(`(()=>{const b=document.querySelector('[data-pill=report]').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`);
  for (const type of ['mouseDown', 'mouseUp']) wc.sendInputEvent({ type, x: Math.round(r[0]), y: Math.round(r[1]), button: 'left', clickCount: 1 });
  await sleep(600);

  const snap = () => ev(`(()=>{
    const lcd=document.querySelector('[data-lcd]').getBoundingClientRect(); const v=document.querySelector('[data-view=report]');
    const R=(el)=>{const b=el.getBoundingClientRect();return {l:b.left-lcd.left-1,r:b.right-lcd.left-1,t:b.top-lcd.top-1,b:b.bottom-lcd.top-1}};
    return {tab:v.dataset.tab,text:v.innerText.replace(/\\s+/g,' ').trim(),
      big:v.querySelector('[data-focus-time]')?.textContent??null, bigR:v.querySelector('[data-focus-time]')?R(v.querySelector('[data-focus-time]')):null,
      stats:Object.fromEntries([...v.querySelectorAll('[data-stat]')].map(s=>[s.dataset.stat,s.querySelector('[data-value]').textContent])),
      statRects:[...v.querySelectorAll('[data-stat]')].map(s=>({label:R(s.querySelector('p')),value:R(s.querySelector('[data-value]'))})),
      days:[...v.querySelectorAll('[data-day]')].map(d=>({overflow:d.querySelector('[data-overflow]').textContent,blocks:d.querySelectorAll('[data-block]').length,letter:d.querySelector('[data-letter]').textContent,inverted:getComputedStyle(d.querySelector('[data-letter]')).backgroundColor!=='rgba(0, 0, 0, 0)',today:d.hasAttribute('data-today'),stack:R(d.querySelector('[data-stack]'))})),
      chart:v.querySelector('[data-chart]')?R(v.querySelector('[data-chart]')):null,
      footer:!!v.querySelector('[data-footer]'), scrollW:document.documentElement.scrollWidth, clientW:document.documentElement.clientWidth}})()`);

  // ---- today tab
  const t = await snap(); await shot('today');
  check('today tab', t.tab, 'today');
  for (const s of ['report', 'today', 'focus time', 'sessions', 'goal', 'B back']) if (!t.text.includes(s)) failures.push(`today: missing text "${s}"`);
  check('today focus time', t.big, exp.focus); check('today sessions', t.stats.sessions, exp.sessions); check('today goal', t.stats.goal, exp.goal);
  const inLcd = (rect, label) => { if (rect.l < 0 || rect.r > 394 || rect.t < 0 || rect.b > 310) failures.push(`${label} outside LCD: ${JSON.stringify(rect)}`); };
  inLcd(t.bigR, 'today big text'); t.statRects.forEach((s, i) => { inLcd(s.value, `today stat ${i} value`); if (s.value.l < s.label.r + 8) failures.push(`today stat ${i}: value overlaps label`); });
  check('today value right edge', t.statRects.map((s) => Math.round(s.value.r - 1.44)), [356, 356]);

  // ---- week tab (re-read on switch)
  await press('Right'); const w = await snap(); await shot('week');
  check('week tab', w.tab, 'week');
  for (const s of ['report', 'week', 'total', 'streak', 'B back']) if (!w.text.includes(s)) failures.push(`week: missing text "${s}"`);
  check('week total', w.stats.total, exp.total); check('week streak', w.stats.streak, exp.streak);
  check('week letters', w.days.map((d) => d.letter).join(''), 'mtwtfss');
  check('week blocks', w.days.map((d) => d.blocks), perDay.map((n, i) => (i > dow ? 0 : Math.min(10, n))));
  check('week overflow', w.days.map((d) => d.overflow), perDay.map((n, i) => (i <= dow && n > 10 ? `+${n - 10}` : '')));
  check('week inverted letter', w.days.map((d) => d.inverted), days.map((_, i) => i === dow));
  check('week future blocks', w.days.filter((_, i) => i > dow).map((d) => d.blocks), w.days.filter((_, i) => i > dow).map(() => 0));
  check('week stack boxes constant', new Set(w.days.map((d) => `${d.stack.t}/${d.stack.b}`)).size, 1);
  inLcd(w.chart, 'chart'); w.statRects.forEach((s, i) => { inLcd(s.value, `week stat ${i} value`); if (s.value.l < s.label.r + 8) failures.push(`week stat ${i}: value overlaps label`); });
  if (SCENARIO === 'week-mixed') {
    const overflowDays = w.days.map((d) => d.overflow);
    if (!overflowDays.includes('+2')) failures.push('week-mixed: no "+2" anywhere');
    if (dow >= 2) { check('week-mixed Wednesday overflow', w.days[2].overflow, '+2'); check('week-mixed Wednesday blocks', w.days[2].blocks, 10); }
  }
  if (SCENARIO === 'empty') { check('empty week total', w.stats.total, '0m'); check('empty week streak', w.stats.streak, '0 days'); check('empty week blocks', w.days.reduce((a, d) => a + d.blocks, 0), 0); }
  if (SCENARIO === 'today-light') { check('today-light focus', exp.focus, '1h 15m'); check('today-light goal', exp.goal, `3/${goal}`); }
  if (SCENARIO === 'streak-3') check('streak-3', w.stats.streak, '3 days');
  if (SCENARIO === 'streak-broken') check('streak-broken', w.stats.streak, '1 day');
  if (SCENARIO === 'stress') check('stress sample', [t.big, t.stats.goal, w.stats.streak], ['41h 15m', `99/${goal}`, '10 days']);
  if (SCENARIO === 'corrupt') {
    if (!fs.existsSync(path.join(UD, 'sessions.corrupt.json'))) failures.push('corrupt: sessions.corrupt.json was not created');
    check('corrupt report is empty', [t.big, t.stats.sessions], ['0m', '0']);
  }
  if (w.scrollW > w.clientW) failures.push('page scrolls horizontally');

  // ---- back to today, then B leaves the screen
  await press('Left'); check('left returns to today', (await snap()).tab, 'today');
  await press('B'); await sleep(300);
  check('B returns to the timer', await ev(`document.querySelector('[data-view]')?.dataset.view`), 'timer');

  console.log('RESULT ' + JSON.stringify({ failures, today: [t.big, t.stats.sessions, t.stats.goal], week: [w.stats.total, w.stats.streak, w.days.map((d) => d.blocks + d.overflow)] }));
  app.exit(0);
});
