import { useCallback, useEffect, useRef, useState } from "react";
import { playClick } from "../../audio/uiSfx";
import { chartBlocks, formatDuration, formatStreak, getTodayStats, getWeekStats, MAX_BLOCKS, type ReportEntry } from "../report";
import { clearSessions, getSessions } from "../sessions";
import { ResetConfirm, ResetMessage } from "./LcdResetReport";
import LcdTabRow from "./LcdTabRow";

// In-LCD report screen (Figma nodes 1279:33494 / 1279:33229 "today", 1279:34290 /
// 1279:33893 "week"). Numbers come from the session log (see report.ts), which is
// re-read every time the screen opens and on every tab switch.
//
// Keyboard (window keydown, only while the report is open):
//   ← →      switch between today and week
//   R        reset report: ask, then delete all saved sessions (see LcdResetReport)
//   B/Esc    back to the timer view (modifiers and key repeat are ignored)

type Tab = 'today' | 'week';
// The report itself, or one of the reset screens that replace it.
type Mode = 'report' | 'confirm' | 'success' | 'error';
const TABS: Tab[] = ['today', 'week'];
const NAV_GAP_MS = 60;
const DAY_LETTERS = ['m', 't', 'w', 't', 'f', 's', 's'];

interface Loaded {
  sessions: ReportEntry[];
  now: number;
}

interface LcdReportProps {
  sessionGoal: number;
  onClose: () => void;
}

export default function LcdReport({ sessionGoal, onClose }: LcdReportProps) {
  const [tab, setTab] = useState<Tab>('today');
  const [mode, setMode] = useState<Mode>('report');
  const [data, setData] = useState<Loaded | null>(null);
  const request = useRef(0);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  const load = useCallback(() => {
    const id = ++request.current;
    getSessions().then((sessions) => {
      if (id === request.current) setData({ sessions, now: Date.now() });
    });
  }, []);

  useEffect(() => { load(); }, [load]);

  const switchTab = useCallback(() => {
    playClick({ minGapMs: NAV_GAP_MS });
    setTab((current) => (current === 'today' ? 'week' : 'today'));
    load();
  }, [load]);

  const openReset = useCallback(() => {
    playClick({ minGapMs: NAV_GAP_MS });
    setMode('confirm');
  }, []);

  // Back on the report from a reset screen: show the empty state at once and
  // re-read the log, so nothing stale is left on screen.
  const backToReport = useCallback((cleared: boolean) => {
    if (cleared) setData({ sessions: [], now: Date.now() });
    load();
    setMode('report');
  }, [load]);

  const confirmReset = useCallback(async () => {
    const result = await clearSessions();
    if (!mounted.current) return;
    setMode(result.ok ? 'success' : 'error');
  }, []);

  const handlers = useRef({ onClose, switchTab, openReset });
  handlers.current = { onClose, switchTab, openReset };

  useEffect(() => {
    if (mode !== 'report') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      if (key === 'b' || key === 'Escape') {
        event.preventDefault();
        if (!event.repeat) handlers.current.onClose();
      } else if (key === 'r') {
        event.preventDefault();
        if (!event.repeat) handlers.current.openReset();
      } else if (key === 'ArrowLeft' || key === 'ArrowRight') {
        event.preventDefault();
        handlers.current.switchTab();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode]);

  return (
    <div className="lcd-view app-no-drag absolute inset-0" data-view="report" data-tab={tab} data-mode={mode}>
      {mode === 'confirm' && <ResetConfirm onCancel={() => backToReport(false)} onConfirm={confirmReset} />}
      {mode === 'success' && <ResetMessage mode="success" text="history deleted" onDone={() => backToReport(true)} />}
      {mode === 'error' && <ResetMessage mode="error" text="could not delete" onDone={() => backToReport(false)} />}
      {mode === 'report' && (
        <>
          <p className="lcd-label absolute left-[197.5px] top-[26px] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap">report</p>
          <LcdTabRow name={tab} onSwitch={switchTab} />
          {data && (tab === 'today' ? <TodayTab data={data} sessionGoal={sessionGoal} /> : <WeekTab data={data} />)}
          <ReportFooter onReset={openReset} onBack={onClose} />
        </>
      )}
    </div>
  );
}

// "R reset" and "B back": two fixed 69 × 22 buttons, 32px apart, centred as a 170px group.
function ReportFooter({ onReset, onBack }: { onReset: () => void; onBack: () => void }) {
  // The trailing letter-spacing is cancelled on both words: exactly 8px between them, content truly centred.
  const button = (letter: string, label: string, onClick: () => void) => (
    <button type="button" className="lcd-menu-text flex h-[22px] w-[69px] items-center justify-center gap-[8px] cursor-pointer" onClick={onClick} aria-label={`${label} (${letter})`} data-footer data-footer-action={label}>
      <span className="-mr-[1.44px]">{letter}</span><span className="-mr-[1.44px]">{label}</span>
    </button>
  );
  return (
    <div className="absolute left-1/2 top-[275px] -translate-x-1/2 flex items-center gap-[32px]" data-footer-actions>
      {button('R', 'reset', onReset)}
      {button('B', 'back', onBack)}
    </div>
  );
}

// Two 24px rows, 10px apart, in a 315px block centred on y 235; values right-aligned.
function StatsList({ rows }: { rows: [string, string][] }) {
  return (
    <div className="absolute left-[41px] top-[206px] w-[315px] flex flex-col gap-[10px]" data-stats>
      {rows.map(([label, value]) => (
        <div key={label} className="flex h-[24px] items-center justify-between" data-stat={label}>
          <p className="lcd-menu-text">{label}</p>
          {/* Cancel CSS's trailing letter-spacing so the value ends at the block's right edge. */}
          <p className="lcd-menu-text -mr-[1.44px] tabular-nums" data-value>{value}</p>
        </div>
      ))}
    </div>
  );
}

function TodayTab({ data, sessionGoal }: { data: Loaded; sessionGoal: number }) {
  const stats = getTodayStats(data.sessions, data.now, sessionGoal);
  return (
    <>
      <p className="lcd-report-big absolute left-1/2 top-[118px] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap" data-focus-time>{formatDuration(stats.minutes)}</p>
      <p className="lcd-report-sub absolute left-[197.5px] top-[159.5px] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap">focus time</p>
      <StatsList rows={[['sessions', String(stats.sessions)], ['goal', `${stats.sessions}/${stats.goal}`]]} />
    </>
  );
}

function WeekTab({ data }: { data: Loaded }) {
  const week = getWeekStats(data.sessions, data.now);
  return (
    <>
      {/* 7 columns × 20 + 6 gaps × 24 = 284 wide; every column reserves its overflow label and a full 10-block stack. */}
      <div className="absolute left-[55px] top-[89px] w-[284px] h-[92px] flex items-end gap-[24px]" data-chart>
        {week.days.map((day, i) => {
          const { blocks, overflow } = chartBlocks(day.sessions);
          return (
            <div key={day.date} className="flex w-[20px] flex-col items-center gap-[4px]" data-day={i} data-today={day.isToday || undefined} data-sessions={day.sessions}>
              <p className="lcd-report-overflow h-[10px] w-[20px] text-center text-[var(--lcd-soft)]" data-overflow>{overflow}</p>
              <div className="flex h-[58px] w-[20px] flex-col-reverse justify-start gap-[2px]" data-stack>
                {!day.isFuture && Array.from({ length: Math.min(blocks, MAX_BLOCKS) }, (_, b) => (
                  <div key={b} className="h-[4px] w-[20px] shrink-0 bg-[var(--lcd-soft)]" data-block />
                ))}
              </div>
              <div className={`lcd-report-day flex h-[16px] w-[20px] items-center justify-center ${day.isToday ? 'bg-[var(--lcd-soft)] text-[var(--lcd)]' : 'text-[var(--lcd-soft)]'}`} data-letter>
                {DAY_LETTERS[i]}
              </div>
            </div>
          );
        })}
      </div>
      <StatsList rows={[['total', formatDuration(week.totalMinutes)], ['streak', formatStreak(week.streak)]]} />
    </>
  );
}
