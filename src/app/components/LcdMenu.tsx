import { useCallback, useEffect, useRef, useState } from "react";
import {
  BREAK_OPTIONS,
  GOAL_MAX,
  GOAL_MIN,
  PET_OPTIONS,
  PET_STYLE_OPTIONS,
  SOUND_OPTIONS,
  Settings,
  SoundChannel,
  THEME_OPTIONS,
  VOLUME_STEPS,
  WORK_OPTIONS,
  levelToVolume,
  volumeToLevel,
} from "../settings";
import { playClick } from "../../audio/uiSfx";
import { usePrefersReducedMotion } from "../lcd";
import LcdBackFooter from "./LcdBackFooter";
import LcdTabRow, { CaretButton, RowMarker } from "./LcdTabRow";
import caretLeftIcon from "../../assets/figma/caret-left.svg";
import caretRightIcon from "../../assets/figma/caret-right.svg";

// In-LCD settings menu (Figma nodes 1206:17091 "pomodoro" and 1206:17725 "work sessions").
//
// Keyboard (window keydown, only while the menu is open):
//   ↑ ↓      move the selection (the "‹ pomodoro ›" tab switcher is row 0)
//   ← →      change the selected value, or switch tab on row 0
//   B/Esc    back: close the menu
// Six rows fit at the Figma spacing; the list scrolls (keys, wheel or trackpad) and
// follows the selection.
// Every change is saved and applied immediately; there is no separate confirm.

// Held arrow keys repeat; clicks are spaced at least this far apart.
const NAV_GAP_MS = 60;

type Tab = 'pomodoro' | 'work sessions';
const TABS: Tab[] = ['pomodoro', 'work sessions'];

type RowId = 'focus' | 'break' | 'goal' | 'pet' | 'style' | 'theme' | 'volume' | 'sound';
const ROWS: RowId[] = ['focus', 'break', 'goal', 'pet', 'style', 'theme', 'volume', 'sound'];

// Rows are 24px with 10px between them.
const ROW_PITCH = 34;
const ROW_GAP = 10;
const VISIBLE_ROWS = 6;
const LIST_HEIGHT = VISIBLE_ROWS * ROW_PITCH - ROW_GAP;

// With a single option there is nothing to switch to: no ‹ › carets, ←/→ do nothing.
const hasChoices = (row: RowId) => (row === 'pet' ? PET_OPTIONS.length > 1 : true);
const SOUND_LABEL: Record<SoundChannel, string> = { off: 'off', rain: 'rain', lofi: 'lo-fi hip hop', synthwave: 'synthwave' };

// Step through a list: clamped for lengths/numbers, wrapping for named choices.
function step<T>(options: readonly T[], current: T, delta: number, wrap: boolean): T {
  const index = Math.max(0, options.indexOf(current));
  const next = wrap ? (index + delta + options.length) % options.length : Math.min(options.length - 1, Math.max(0, index + delta));
  return options[next];
}

function changeRow(row: RowId, settings: Settings, delta: number): Partial<Settings> | null {
  switch (row) {
    case 'focus':
      return { workMinutes: step(WORK_OPTIONS, settings.workMinutes, delta, false) };
    case 'break':
      return { breakMinutes: step(BREAK_OPTIONS, settings.breakMinutes, delta, false) };
    case 'goal':
      return { sessionGoal: Math.min(GOAL_MAX, Math.max(GOAL_MIN, settings.sessionGoal + delta)) };
    case 'pet':
      return PET_OPTIONS.length > 1 ? { petType: step(PET_OPTIONS, settings.petType, delta, true) } : null;
    case 'style':
      return { petStyle: step(PET_STYLE_OPTIONS, settings.petStyle, delta, true) };
    case 'theme':
      return { theme: step(THEME_OPTIONS, settings.theme, delta, true) };
    case 'volume':
      return { volume: levelToVolume(volumeToLevel(settings.volume) + delta) };
    case 'sound':
      return { sound: step(SOUND_OPTIONS, settings.sound, delta, true) };
  }
}

interface LcdMenuProps {
  settings: Settings;
  onSettingsChange: (partial: Partial<Settings>) => void;
  onClose: () => void;
}

export default function LcdMenu({ settings, onSettingsChange, onClose }: LcdMenuProps) {
  const [tab, setTab] = useState<Tab>('pomodoro');
  // 0 = tab switcher, 1..8 = ROWS (pomodoro tab only).
  const [selected, setSelected] = useState(1);
  const rowCount = tab === 'pomodoro' ? ROWS.length + 1 : 1;
  const reducedMotion = usePrefersReducedMotion();
  const listRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);

  // Keep the selected row in view, moving the list as little as possible.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const top = Math.max(0, selected - 1) * ROW_PITCH;
    const lowest = top - (VISIBLE_ROWS - 1) * ROW_PITCH;
    const target = Math.min(top, Math.max(lowest, list.scrollTop));
    if (Math.abs(target - list.scrollTop) > 0.5) list.scrollTo({ top: target, behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [selected, tab, reducedMotion]);

  const switchTab = useCallback((delta: number) => {
    playClick({ minGapMs: NAV_GAP_MS });
    setTab((current) => step(TABS, current, delta, true));
    setSelected(0);
  }, []);

  const change = useCallback((row: RowId, delta: number) => {
    const partial = changeRow(row, settings, delta);
    if (!partial) return;
    // Click only when the value really changes (not at the end of a list).
    const keys = Object.keys(partial) as (keyof Settings)[];
    if (keys.some((key) => partial[key] !== settings[key])) playClick({ volume: partial.volume, minGapMs: NAV_GAP_MS });
    onSettingsChange(partial);
  }, [settings, onSettingsChange]);

  const selectRow = (index: number) => {
    if (index !== selected) playClick({ minGapMs: NAV_GAP_MS });
    setSelected(index);
  };

  // Keep the latest handlers for the window listener.
  const handlers = useRef({ onClose, switchTab, change, selected, rowCount });
  handlers.current = { onClose, switchTab, change, selected, rowCount };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const h = handlers.current;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;

      switch (key) {
        case 'b':
        case 'Escape':
          event.preventDefault();
          if (!event.repeat) h.onClose();
          return;
        case 'ArrowUp':
          event.preventDefault();
          if (h.rowCount > 1) playClick({ minGapMs: NAV_GAP_MS });
          setSelected((s) => (s - 1 + h.rowCount) % h.rowCount);
          return;
        case 'ArrowDown':
          event.preventDefault();
          if (h.rowCount > 1) playClick({ minGapMs: NAV_GAP_MS });
          setSelected((s) => (s + 1) % h.rowCount);
          return;
        case 'ArrowLeft':
        case 'ArrowRight': {
          event.preventDefault();
          const delta = key === 'ArrowLeft' ? -1 : 1;
          if (h.selected === 0) h.switchTab(delta);
          else h.change(ROWS[h.selected - 1], delta);
          return;
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const valueFor = (row: RowId): string => {
    switch (row) {
      case 'focus': return String(settings.workMinutes);
      case 'break': return String(settings.breakMinutes);
      case 'goal': return String(settings.sessionGoal);
      case 'pet': return settings.petType;
      case 'style': return settings.petStyle;
      case 'theme': return settings.theme;
      case 'sound': return SOUND_LABEL[settings.sound];
      case 'volume': return '';
    }
  };

  return (
    <div className="lcd-view app-no-drag absolute inset-0" data-view="menu" data-tab={tab}>
      {/* Header */}
      <p className="lcd-label absolute left-[197.5px] top-[26px] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap">menu</p>

      {/* Tab switcher (row 0). The marker sits in the same left gutter as the rows below (x 24 of the LCD; this row starts at x 82). */}
      <LcdTabRow name={tab} onSwitch={switchTab} selected={selected === 0} onClick={() => selectRow(0)} marker={selected === 0 && <RowMarker left={-58} />} />

      {tab === 'pomodoro' ? (
        <>
        <div
          ref={listRef}
          className="lcd-scroll absolute left-[24px] top-[71px] w-[347px] flex flex-col gap-[10px]"
          style={{ height: LIST_HEIGHT }}
          role="list"
          onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
        >
          {ROWS.map((row, i) => {
            const isSelected = selected === i + 1;
            const showCarets = isSelected && hasChoices(row);
            return (
              <div
                key={row}
                role="listitem"
                className="relative h-[24px] w-full shrink-0 cursor-default"
                data-row={row}
                data-selected={isSelected || undefined}
                onClick={() => selectRow(i + 1)}
              >
                {isSelected && <RowMarker />}
                <p className="lcd-menu-text absolute left-[32px] top-[12px] -translate-y-1/2">{row}</p>
                <div className="absolute right-0 top-1/2 -translate-y-1/2 flex items-center gap-[8px]">
                  {showCarets && <CaretButton icon={caretLeftIcon} label={`Decrease ${row}`} onClick={() => change(row, -1)} />}
                  {row === 'volume' ? (
                    <VolumeBlocks volume={settings.volume} onChange={(volume) => { setSelected(i + 1); if (volume !== settings.volume) playClick({ volume }); onSettingsChange({ volume }); }} />
                  ) : (
                    // Right-aligned values: cancel CSS's trailing letter-spacing (Figma has none).
                    <p className={`lcd-menu-text text-center tabular-nums ${showCarets ? '' : '-mr-[1.44px]'}`} data-value>{valueFor(row)}</p>
                  )}
                  {showCarets && <CaretButton icon={caretRightIcon} label={`Increase ${row}`} onClick={() => change(row, 1)} />}
                </div>
              </div>
            );
          })}
        </div>
        <ScrollMark scrollTop={scrollTop} />
        </>
      ) : (
        <p className="lcd-coming-soon absolute left-1/2 top-[calc(50%+0.5px)] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap">coming soon...</p>
      )}

      <LcdBackFooter onBack={onClose} />
    </div>
  );
}

// Shows that the list continues: a thin track with a solid thumb, right of the values.
function ScrollMark({ scrollTop }: { scrollTop: number }) {
  const content = ROWS.length * ROW_PITCH - ROW_GAP;
  const thumb = Math.round((LIST_HEIGHT / content) * LIST_HEIGHT);
  const top = (scrollTop / (content - LIST_HEIGHT)) * (LIST_HEIGHT - thumb);
  return (
    <div aria-hidden className="absolute left-[380px] top-[71px] w-[2px] pointer-events-none" style={{ height: LIST_HEIGHT }} data-scroll-mark>
      <div className="absolute inset-0 bg-[var(--lcd-ink)] opacity-20" />
      <div className="absolute left-0 w-full bg-[var(--lcd-ink)]" style={{ height: thumb, top }} data-scroll-thumb />
    </div>
  );
}

// Figma node 1199:12749: five 10 × 14 blocks, 4px apart, 1px #303928 outline;
// filled blocks are solid. Clicking block n sets the level to n; clicking the
// only filled block (n = 1) turns the volume off.
function VolumeBlocks({ volume, onChange }: { volume: number; onChange: (volume: number) => void }) {
  const level = volumeToLevel(volume);
  return (
    <div className="flex items-center gap-[4px]" role="group" aria-label={`Volume ${level} of ${VOLUME_STEPS}`} data-volume-level={level}>
      {Array.from({ length: VOLUME_STEPS }, (_, i) => {
        const blockLevel = i + 1;
        return (
          <button
            key={i}
            type="button"
            aria-label={`Set volume to ${blockLevel} of ${VOLUME_STEPS}`}
            onClick={(event) => {
              event.stopPropagation();
              onChange(levelToVolume(blockLevel === 1 && level === 1 ? 0 : blockLevel));
            }}
            className={`block w-[10px] h-[14px] border border-solid border-[var(--lcd-ink)] cursor-pointer ${blockLevel <= level ? 'bg-[var(--lcd-ink)]' : 'bg-transparent'}`}
          />
        );
      })}
    </div>
  );
}
