import { ReactNode, useEffect, useRef, useState } from "react";
import { PomodoroTimer, lcdLabel, lcdTime } from "../timer";
import { Settings } from "../settings";
import { usePrefersReducedMotion } from "../lcd";
import { getCatState } from "../petSprites";
import { playClick, setClickVolumeSource } from "../../audio/uiSfx";
import CatSprite from "./CatSprite";
import DotPet from "./DotPet";
import Ground from "./Ground";
import SoundWave from "./SoundWave";
import LcdMenu from "./LcdMenu";
import LcdReport from "./LcdReport";
import xIcon from "../../assets/figma/x.svg";
import minusIcon from "../../assets/figma/minus.svg";
import slidersIcon from "../../assets/figma/sliders-horizontal.svg";
import slidersActiveIcon from "../../assets/figma/sliders-horizontal-active.svg";
import chartBarIcon from "../../assets/figma/chart-bar.svg";
import chartBarActiveIcon from "../../assets/figma/chart-bar-active.svg";
import playIcon from "../../assets/figma/play.svg";
import pauseIcon from "../../assets/figma/pause.svg";
import restartIcon from "../../assets/figma/restart.svg";
import soundLowIcon from "../../assets/figma/sound-low.svg";
import soundMuteIcon from "../../assets/figma/sound-mute.svg";

// The whole gadget (Figma "Main", node 1206:16868): 440 × 560 body with window
// buttons, the LCD (timer view or in-screen menu), the round Play/Pause, Reset
// and Mute buttons, the Sound Wave speaker and the menu/stats pill.

// Grey ring around the round buttons, and the dark rim inside it.
const RING = "var(--ring)";
const PILL = "var(--pill)";
const RIM = "linear-gradient(225deg, rgb(42, 39, 41) 0%, rgb(18, 17, 18) 100%)";
const BEVEL_RED = "shadow-[inset_4px_-4px_4px_0px_rgba(0,0,0,0.12),inset_-4px_4px_4px_0px_rgba(255,255,255,0.3)]";
const BEVEL_GREY = "shadow-[inset_4px_-4px_4px_0px_rgba(0,0,0,0.2),inset_-4px_4px_4px_0px_rgba(255,255,255,0.1)]";
const FOCUS_RING = "outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]";
const SAVED_MS = 1000;

// A mouse click must not leave the button focused (focus-visible would show its
// ring as soon as a key is pressed). Keyboard users keep focus: this only
// reacts to the mouse.
function releaseMouseFocus(event: React.PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse') return;
  const button = (event.target as HTMLElement).closest('button');
  if (button) button.blur();
}

interface DeviceProps {
  timer: PomodoroTimer;
  settings: Settings;
  onSettingsChange: (partial: Partial<Settings>) => void;
}

export default function Device({ timer, settings, onSettingsChange }: DeviceProps) {
  const api = window.electronAPI;
  const reducedMotion = usePrefersReducedMotion();
  // Which screen the LCD shows. The timer keeps running behind every one of them.
  const [screen, setScreen] = useState<'timer' | 'menu' | 'report'>('timer');
  // "saved" in place of the session label for a moment after closing a menu that changed something.
  const [showSaved, setShowSaved] = useState(false);
  const menuChanged = useRef(false);

  // Keyboard focus must not linger on a pill button once its screen is gone: a
  // key press (B, Esc, ⌘,) while it is focused would make the browser draw the
  // focus ring on a button that should look completely default.
  const pillRef = useRef<HTMLDivElement>(null);
  const releasePill = (which?: 'menu' | 'report') => {
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && pillRef.current?.contains(focused) && (!which || focused.dataset.pill === which)) focused.blur();
  };

  setClickVolumeSource(() => ({ volume: settings.volume, muted: settings.muted }));

  const openMenu = () => {
    playClick();
    menuChanged.current = false;
    setShowSaved(false);
    releasePill('report'); // switching away from the report: its button goes back to default
    setScreen('menu');
  };
  // Closing the menu back to the timer view (B, Esc, ⌘, or the Menu button).
  // Changes were already saved as they were made.
  const closeMenu = () => {
    playClick();
    releasePill();
    setScreen('timer');
    if (menuChanged.current) setShowSaved(true);
  };
  const toggleMenu = () => (screen === 'menu' ? closeMenu() : openMenu());
  // The report never shows "saved"; switching to it from the menu just leaves the menu.
  const openReport = () => {
    playClick();
    setShowSaved(false);
    releasePill('menu'); // switching away from the menu: its button goes back to default
    setScreen('report');
  };
  const closeReport = () => {
    playClick();
    releasePill();
    setScreen('timer');
  };
  const toggleReport = () => (screen === 'report' ? closeReport() : openReport());
  const changeFromMenu = (partial: Partial<Settings>) => {
    const keys = Object.keys(partial) as (keyof Settings)[];
    if (keys.some((key) => partial[key] !== settings[key])) menuChanged.current = true;
    onSettingsChange(partial);
  };

  useEffect(() => {
    if (!showSaved) return;
    const timeout = window.setTimeout(() => setShowSaved(false), SAVED_MS);
    return () => clearTimeout(timeout);
  }, [showSaved]);

  const toggleMenuRef = useRef(toggleMenu);
  toggleMenuRef.current = toggleMenu;

  // ⌘, toggles the menu: via the app menu in Electron, via the keyboard in a browser.
  useEffect(() => {
    if (api) return api.onToggleMenu(() => toggleMenuRef.current());
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === ',' && !event.repeat) {
        event.preventDefault();
        toggleMenuRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [api]);

  const toggleMute = () => onSettingsChange({ muted: !settings.muted });
  const toggleMuteRef = useRef(toggleMute);
  toggleMuteRef.current = toggleMute;

  // M toggles mute (no modifiers, so ⌘M still minimizes).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      if (event.key.toLowerCase() === 'm') {
        event.preventDefault();
        toggleMuteRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div
      className={`relative w-[440px] h-[560px] rounded-[56px] overflow-clip font-['Geist',sans-serif] ${api ? 'app-drag' : 'shadow-[8px_8px_40px_0px_rgba(12,12,13,0.07),0px_4px_12px_0px_rgba(38,38,38,0.08)]'}`}
      data-device
      data-theme={settings.theme}
      onPointerUp={releaseMouseFocus}
    >
      <div aria-hidden className="absolute inset-0 rounded-[56px] bg-gradient-to-b from-[var(--body-top)] to-[var(--body-bottom)] pointer-events-none" />

      {settings.theme !== 'green' && <ThemeFilters />}

      {/* Window buttons (Electron only) */}
      {api && (
        <div className="absolute left-[24px] top-[24px] w-[392px] h-[26px]">
          <div className="absolute left-0 top-1/2 -translate-y-1/2 flex items-center gap-[10px]">
            <WindowButton icon={xIcon} label="Close" onClick={api.hideWindow} />
            <WindowButton icon={minusIcon} label="Minimize" onClick={api.minimizeWindow} />
          </div>
        </div>
      )}

      {/* Screen bezel */}
      <div className="absolute left-[12px] top-[60px] w-[416px] h-[332px] rounded-[48px] bg-[#141414] shadow-[0px_4px_4px_0px_var(--body-lip)] pointer-events-none">
        <div className="absolute inset-0 rounded-[inherit] shadow-[inset_4px_4px_4px_0px_rgba(0,0,0,0.5),inset_-4px_4px_4px_0px_rgba(255,255,255,0.12)]" />
      </div>

      {/* LCD */}
      <div className="lcd absolute left-[22px] top-[70px] w-[396px] h-[312px] rounded-[40px] overflow-clip bg-[var(--lcd)] text-[var(--lcd-ink)]" data-lcd>
        {/* Content box inside the 1px border: Figma positions are measured from here */}
        <div className="absolute inset-[1px]">
          <div aria-hidden className="lcd-scanlines absolute inset-0 pointer-events-none" />
          {screen === 'menu' ? (
            <LcdMenu key="menu" settings={settings} onSettingsChange={changeFromMenu} onClose={closeMenu} />
          ) : screen === 'report' ? (
            <LcdReport key="report" sessionGoal={settings.sessionGoal} onClose={closeReport} />
          ) : (
            <LcdTimerView key="timer" timer={timer} petType={settings.petType} petStyle={settings.petStyle} reducedMotion={reducedMotion} showSaved={showSaved} />
          )}
        </div>
        {/* 1px border: Figma's code says white, but its render is only ~4% lighter than the LCD. */}
        <div aria-hidden className="absolute inset-0 rounded-[40px] border border-white/[0.04] pointer-events-none" />
      </div>

      {/* Play / Pause: 128 ring, 104 rim, 96 red face */}
      <RoundButton
        left={32} top={408} ring={12} rim={104} face={96}
        faceClass="bg-[#ff3213] group-hover:bg-[#e62a0e]" bevel={BEVEL_RED}
        label={timer.running ? 'Pause' : 'Play'}
        onClick={timer.startPause}
      >
        <img src={timer.running ? pauseIcon : playIcon} alt="" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 size-[56px]" draggable={false} />
      </RoundButton>

      {/* Reset: 88 ring, 72 rim, 66 face */}
      <RoundButton
        left={320} top={411} ring={8} rim={72} face={66}
        faceClass="bg-[var(--key)] group-hover:bg-[var(--key-hover)]" bevel={BEVEL_GREY}
        label="Reset"
        onClick={timer.reset}
      >
        <img src={restartIcon} alt="" data-key-icon className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 size-[28px]" draggable={false} />
      </RoundButton>

      {/* Mute: 64 ring, 48 rim, 42 face; sound-low / sound-mute icons */}
      <RoundButton
        left={282} top={472} ring={8} rim={48} face={42}
        faceClass="bg-[var(--key)] group-hover:bg-[var(--key-hover)]" bevel={BEVEL_GREY}
        label="Mute" title={settings.muted ? 'Unmute (M)' : 'Mute (M)'} pressed={settings.muted}
        onClick={toggleMute}
        data-muted={settings.muted || undefined}
      >
        <SoundIcon muted={settings.muted} />
      </RoundButton>

      {/* Speaker */}
      <div className="absolute left-[197px] top-[430px]">
        <SoundWave audible={timer.audible} reducedMotion={reducedMotion} />
      </div>

      {/* Menu / stats pill */}
      <div ref={pillRef} className="absolute left-[184px] top-[502px] p-[4px] flex items-center gap-[12px] rounded-full" style={{ background: PILL }}>
        <PillButton pill="menu" icon={slidersIcon} activeIcon={slidersActiveIcon} active={screen === 'menu'} label="Menu" title="Menu (⌘,)" onClick={toggleMenu} />
        <PillButton pill="report" icon={chartBarIcon} activeIcon={chartBarActiveIcon} active={screen === 'report'} label="Report" title="Report" onClick={toggleReport} />
      </div>

      {/* Body inner shadows */}
      <div aria-hidden className="absolute inset-0 rounded-[inherit] pointer-events-none shadow-[inset_-2px_2px_4px_0px_rgba(0,0,0,0.1),inset_0px_-2px_4px_0px_rgba(0,0,0,0.1),inset_2px_0px_4px_0px_rgba(255,255,255,0.4)]" />
    </div>
  );
}

// Recolour an image to one theme colour, keeping its transparency (themes.css).
const TINTS = { 'tint-lcd': '--lcd-ink', 'tint-key': '--key-icon', 'tint-body': '--body-icon', 'tint-grill': '--grill' };
function ThemeFilters() {
  return (
    <svg aria-hidden width="0" height="0" className="absolute">
      {Object.entries(TINTS).map(([id, color]) => (
        <filter key={id} id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feFlood style={{ floodColor: `var(${color})` }} />
          <feComposite in2="SourceAlpha" operator="in" />
        </filter>
      ))}
    </svg>
  );
}

// --- LCD: timer view ----------------------------------------------------------

interface LcdTimerViewProps {
  timer: PomodoroTimer;
  petType: Settings['petType'];
  petStyle: Settings['petStyle'];
  reducedMotion: boolean;
  showSaved: boolean;
}

function LcdTimerView({ timer, petType, petStyle, reducedMotion, showSaved }: LcdTimerViewProps) {
  const petState = getCatState(timer);
  return (
    <div className="lcd-view absolute inset-0" data-view="timer">
      <p className="lcd-label absolute left-[197px] top-[42px] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap">
        {showSaved ? <span className="lcd-saved" data-saved>saved</span> : lcdLabel(timer)}
      </p>

      <p className="lcd-time absolute left-1/2 top-[calc(50%-39px)] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap">
        <TimeText text={lcdTime(timer)} blink={timer.running} />
      </p>

      {petStyle === 'dots' ? (
        <DotPet petType={petType} state={petState} reducedMotion={reducedMotion} />
      ) : (
        <>
          <Ground moving={petState === 'walk' && !reducedMotion} />
          <CatSprite petType={petType} state={petState} reducedMotion={reducedMotion} />
        </>
      )}
    </div>
  );
}

// "MM:SS" with a colon that blinks once a second while the timer runs (CSS;
// static with reduced motion). Other text (the goal summary) renders as is.
function TimeText({ text, blink }: { text: string; blink: boolean }) {
  const colon = text.indexOf(':');
  if (colon < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, colon)}
      <span key={String(blink)} className={blink ? 'lcd-colon-blink' : undefined} data-colon>:</span>
      {text.slice(colon + 1)}
    </>
  );
}

// --- Body buttons -----------------------------------------------------------------

// 24px close / minimize circle in the top bar.
function WindowButton({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`relative block size-[24px] rounded-full overflow-clip cursor-pointer hover:brightness-95 active:scale-[0.9] transition-transform duration-100 ${FOCUS_RING}`}
      style={{ background: RING }}
    >
      <img src={icon} alt="" data-body-icon className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 size-[14px]" draggable={false} />
    </button>
  );
}

interface RoundButtonProps {
  left: number;
  top: number;
  ring: number; // grey ring thickness
  rim: number; // dark rim diameter
  face: number; // face diameter
  faceClass: string;
  bevel: string;
  label: string;
  title?: string; // tooltip: only where the icon is not obvious or there is a shortcut to teach
  pressed?: boolean;
  onClick: () => void;
  children: ReactNode;
  'data-muted'?: boolean;
}

// Round body button: grey ring → dark rim → coloured face with an inner bevel.
// Pressed: the rim and face sink slightly and the bevel deepens.
function RoundButton({ left, top, ring, rim, face, faceClass, bevel, label, title, pressed, onClick, children, ...data }: RoundButtonProps) {
  return (
    <div className="absolute rounded-full" style={{ left, top, padding: ring, background: RING }}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        title={title}
        onClick={onClick}
        className={`group relative block rounded-full overflow-clip cursor-pointer active:scale-[0.97] transition-transform duration-100 ${FOCUS_RING}`}
        style={{ width: rim, height: rim, backgroundImage: RIM }}
        {...data}
      >
        <span
          className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full overflow-clip transition-colors ${faceClass}`}
          style={{ width: face, height: face }}
        >
          {children}
          <span className={`absolute inset-0 rounded-[inherit] pointer-events-none ${bevel} group-active:shadow-[inset_0px_3px_6px_0px_rgba(0,0,0,0.35)]`} />
        </span>
      </button>
    </div>
  );
}

// 26px button in the bottom pill. Default: raised face with the inner bevel and
// the default icon. Active (its screen is open): pressed in - flat face, no
// bevel, the separate active icon.
function PillButton({ pill, icon, activeIcon, active, label, title, onClick }: { pill: 'menu' | 'report'; icon: string; activeIcon: string; active: boolean; label: string; title: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={title}
      onClick={onClick}
      className={`group relative block size-[26px] rounded-full overflow-clip cursor-pointer active:scale-[0.92] transition-transform duration-100 ${FOCUS_RING}`}
      style={{ backgroundImage: RIM }}
      data-active={active || undefined}
      data-pill={pill}
    >
      <span className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 size-[24px] rounded-full overflow-clip bg-[var(--key)] ${active ? '' : 'group-hover:bg-[var(--key-hover)] transition-colors'}`}>
        <img src={active ? activeIcon : icon} alt="" data-key-icon className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 size-[14px]" draggable={false} />
        {!active && <span className={`absolute inset-0 rounded-[inherit] pointer-events-none ${BEVEL_GREY}`} />}
      </span>
    </button>
  );
}

// tdesign sound-low / sound-mute (Figma 1206:17079 / 1206:17075), placed as in
// Figma inside a 20px frame.
function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 size-[20px] overflow-clip" data-sound-icon={muted ? 'mute' : 'low'}>
      {muted ? (
        <span className="absolute inset-[12.5%_7.82%_12.5%_8.33%]">
          <span className="absolute inset-[-4.56%_-3.37%_-4.56%_-2.39%]">
            <img src={soundMuteIcon} alt="" data-key-icon className="block size-full max-w-none" draggable={false} />
          </span>
        </span>
      ) : (
        <span className="absolute inset-[12.5%_16.67%_12.5%_8.33%]">
          <span className="absolute inset-[-4.56%_-2.67%]">
            <img src={soundLowIcon} alt="" data-key-icon className="block size-full max-w-none" draggable={false} />
          </span>
        </span>
      )}
    </span>
  );
}
