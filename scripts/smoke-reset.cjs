// End-to-end check of "reset report" in the real Electron app (built dist/), on a
// temporary userData folder. Run: npm run build && npm run test:smoke:reset
const { app, BrowserWindow } = require('electron');
const path = require('path'); const fs = require('fs'); const os = require('os'); const crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-artifacts'); fs.mkdirSync(OUT, { recursive: true });
const UD = fs.mkdtempSync(path.join(os.tmpdir(), 'bf-reset-'));
setTimeout(() => { console.log('FAIL timeout'); process.exit(1); }, 90000);
process.on('unhandledRejection', (e) => { console.log('FAIL unhandled', e && e.message); process.exit(1); });

const now = Date.now();
const entries = [0, 1, 2].map((i) => ({ endedAt: now - (i + 1) * 60000, minutes: 25, goalReached: false }));
fs.writeFileSync(path.join(UD, 'settings.json'), JSON.stringify({ sessionGoal: 4 }));
fs.writeFileSync(path.join(UD, 'sessions.json'), JSON.stringify(entries));
fs.writeFileSync(path.join(UD, 'sessions.corrupt.json'), 'old garbage');
const hash = (f) => crypto.createHash('sha1').update(fs.readFileSync(path.join(UD, f))).digest('hex');
const settingsHash = hash('settings.json');

require(path.join(ROOT, 'electron/main.cjs'));
app.setPath('userData', UD);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const failures = []; const log = [];
const check = (label, actual, expected) => { const ok = JSON.stringify(actual) === JSON.stringify(expected); log.push(`${ok ? 'ok  ' : 'FAIL'} ${label}${ok ? '' : `: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`}`); if (!ok) failures.push(label); };
const sessionsOnDisk = () => JSON.parse(fs.readFileSync(path.join(UD, 'sessions.json'), 'utf8')).length;

app.whenReady().then(async () => {
  await sleep(2500);
  const wc = BrowserWindow.getAllWindows()[0].webContents;
  const ev = (c) => wc.executeJavaScript(c);
  const press = async (k, wait = 350) => { wc.sendInputEvent({ type: 'keyDown', keyCode: k }); wc.sendInputEvent({ type: 'keyUp', keyCode: k }); await sleep(wait); };
  const click = async (sel) => { const r = await ev(`(()=>{const b=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`); for (const type of ['mouseDown', 'mouseUp']) wc.sendInputEvent({ type, x: Math.round(r[0]), y: Math.round(r[1]), button: 'left', clickCount: 1 }); await sleep(400); };
  const shot = async (n) => fs.writeFileSync(path.join(OUT, `reset-${n}.png`), (await wc.capturePage()).toPNG());
  const state = () => ev(`(()=>{const lcd=document.querySelector('[data-lcd]').getBoundingClientRect();
    const R=(el)=>{if(!el)return null;const b=el.getBoundingClientRect();return [b.left-lcd.left-1,b.top-lcd.top-1,b.width,b.height].map(v=>+v.toFixed(1))};
    const v=document.querySelector('[data-view]');const q=(s)=>v.querySelector(s);
    return {view:v.dataset.view,mode:v.dataset.mode,text:v.innerText.replace(/\\s+/g,' ').trim(),
      focus:q('[data-focus-time]')?.textContent??null, stats:[...v.querySelectorAll('[data-stat] [data-value]')].map(e=>e.textContent),
      footerGroup:R(q('[data-footer-actions]')),footerButtons:[...v.querySelectorAll('[data-footer]')].map(R),
      content:R(q('[data-reset-content]')),rows:[...v.querySelectorAll('[data-row=no],[data-row=yes]')].map(r=>({id:r.dataset.row,sel:r.hasAttribute('data-selected'),box:R(r),marker:R(r.querySelector('[data-row-marker]'))})),
      message:R(q('[data-message]'))}})()`);
  const openReport = async () => { await click('[data-pill=report]'); await sleep(300); };

  // --- Report footer
  await openReport();
  let s = await state();
  check('report: today shows 1h 15m, 3 sessions', [s.focus, s.stats], ['1h 15m', ['3', '3/4']]);
  check('report: footer group 170x22 at x 112 (outer 113), top 275', s.footerGroup, [112, 275, 170, 22]);
  check('report: two 69x22 buttons, 32px apart', s.footerButtons.map((b) => [b[0], b[2], b[3]]), [[112, 69, 22], [213, 69, 22]]);
  check('report: footer text', s.text.endsWith('R reset B back'), true);
  await shot('0-report');

  // --- R opens confirm; Cmd/Ctrl/Alt + R do not
  wc.sendInputEvent({ type: 'keyDown', keyCode: 'R', modifiers: ['meta'] }); wc.sendInputEvent({ type: 'keyUp', keyCode: 'R', modifiers: ['meta'] }); await sleep(300);
  check('Cmd+R is ignored', (await state()).mode, 'report');
  wc.sendInputEvent({ type: 'keyDown', keyCode: 'R', modifiers: ['alt'] }); wc.sendInputEvent({ type: 'keyUp', keyCode: 'R', modifiers: ['alt'] }); await sleep(300);
  check('Alt+R is ignored', (await state()).mode, 'report');
  await press('R');
  s = await state(); await shot('1-confirm');
  check('confirm: texts', ['reset report', 'delete all history?', 'this cannot be undone', 'no', 'yes', 'B back'].every((t) => s.text.includes(t)), true);
  check('confirm: content group 230 wide, centred both axes', [s.content[0] + s.content[2] / 2, s.content[1] + s.content[3] / 2, s.content[2]], [197, 155, 230]);
  check('confirm: rows 88x24, 4px gap', s.rows.map((r) => [r.box[2], r.box[3]]).concat([[s.rows[1].box[1] - s.rows[0].box[1] - 24]]), [[88, 24], [88, 24], [4]]);
  check('confirm: default selection is "no", marker only there at x 0', s.rows.map((r) => [r.id, r.sel, r.marker && [r.marker[0] - r.box[0], r.marker[2], r.marker[3]]]), [['no', true, [0, 20, 20]], ['yes', false, null]]);
  check('confirm: footer B back at top 275, ~67 wide', [s.footerButtons[0][1], Math.round(s.footerButtons[0][2])], [275, 67]);
  await press('Down'); check('Down selects yes', (await state()).rows.map((r) => r.sel), [false, true]);
  await press('Up'); check('Up selects no', (await state()).rows.map((r) => r.sel), [true, false]);

  // --- cancel paths: nothing deleted
  await press('B'); s = await state(); check('B cancels back to report', [s.mode, s.focus], ['report', '1h 15m']); check('B cancel: nothing deleted', sessionsOnDisk(), 3);
  await press('R'); await press('Return'); s = await state(); check('"no" + Enter = cancel', s.mode, 'report'); check('"no" + Enter: nothing deleted', sessionsOnDisk(), 3);
  await press('R'); await press('Escape'); check('Esc cancels', (await state()).mode, 'report');
  await press('R'); await click('[data-view] [data-footer]'); check('footer B back click cancels confirm', (await state()).mode, 'report');
  await press('R'); await click('[data-row=no]'); check('click on "no" cancels', (await state()).mode, 'report'); check('still 3 on disk', sessionsOnDisk(), 3);

  // --- yes + Enter -> success: no footer, all input ignored, auto-return only
  await press('R'); await press('Down'); await press('Return', 250);
  s = await state(); await shot('2-success');
  check('success screen: texts, NO footer', [s.mode, s.text.includes('history deleted'), s.text.includes('reset report'), s.text.includes('B back'), s.footerButtons.length], ['success', true, true, false, 0]);
  check('success message centred (x 197.5 +-1, y ~156)', [Math.abs(s.message[0] + s.message[2] / 2 - 197.5) <= 1, Math.round(s.message[1] + s.message[3] / 2)], [true, 156]);
  check('file now empty list; corrupt file gone; settings.json untouched', [fs.readFileSync(path.join(UD, 'sessions.json'), 'utf8'), fs.existsSync(path.join(UD, 'sessions.corrupt.json')), hash('settings.json') === settingsHash], ['[]', false, true]);
  for (const k of ['X', 'B', 'Escape', 'Return', 'Up', 'Down', 'Left', 'Right', 'R']) await press(k, 30); // all well inside the 1.2 s
  check('keys (B, Esc, Enter, arrows, R) are ignored on success', (await state()).mode, 'success');
  await sleep(1000); s = await state();
  check('success auto-returns to report after ~1.2 s, re-read: empty', [s.mode, s.focus, s.stats], ['report', '0m', ['0', '0/4']]);
  await press('Right'); s = await state(); check('week tab empty after reset', [s.text.includes('0m'), s.text.includes('0 days')], [true, true]); await shot('3-week-empty'); await press('Left');
  await sleep(1500); check('no stray second return (still on report)', (await state()).mode, 'report');

  // --- auto-return (~1.2 s), triggered with a mouse click on "yes"
  // (the main process keeps its log in memory, so log real sessions through the app's own API)
  for (const e of entries) await ev(`window.electronAPI.logSession(${JSON.stringify(e)})`);
  await sleep(400); await press('Left'); await press('Right'); // switching tabs re-reads the log
  check('after logging again the report shows them', (await state()).focus, '1h 15m');
  await press('R'); await click('[data-row=yes]'); await sleep(300);
  check('click on "yes" deletes and shows success', (await state()).mode, 'success');
  await sleep(1300); s = await state();
  check('auto-return to report after ~1.2 s with the empty state', [s.mode, s.focus, s.stats], ['report', '0m', ['0', '0/4']]);

  // --- failure: make the folder read-only so the write fails
  for (const e of entries) await ev(`window.electronAPI.logSession(${JSON.stringify(e)})`);
  await sleep(400); fs.chmodSync(UD, 0o555);
  await press('Left'); await press('Right');
  await press('R'); await press('Down'); await press('Return', 700);
  s = await state(); await shot('4-error');
  fs.chmodSync(UD, 0o755);
  check('error screen', [s.mode, s.text.includes('could not delete'), s.text.includes('reset report'), s.text.endsWith('B back')], ['error', true, true, true]);
  await sleep(1600); check('error screen does not auto-return', (await state()).mode, 'error');
  for (const k of ['Return', 'Up', 'Down', 'Left', 'Right', 'R']) await press(k, 120);
  check('Enter and arrows do nothing on error', (await state()).mode, 'error');
  check('error screen: single B back footer at top 275', [(await state()).footerButtons.length, (await state()).footerButtons[0][1]], [1, 275]);
  await press('B', 300); s = await state();
  check('B on error returns to the REPORT (not confirm) with the data still there', [s.mode, s.focus], ['report', '1h 15m']);
  check('in-memory log kept after failed delete (get-sessions)', (await ev('window.electronAPI.getSessions()')).length, 3);
  check('settings.json never touched', hash('settings.json') === settingsHash, true);
  await press('B', 400); check('B on report still goes back to the timer', (await state()).view, 'timer');

  console.log(log.join('\n')); console.log(failures.length ? `\n${failures.length} FAILED` : '\nAll reset checks passed');
  fs.rmSync(UD, { recursive: true, force: true });
  app.exit(failures.length ? 1 : 0);
});
