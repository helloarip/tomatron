import { useEffect, useRef, useState } from "react";
import { playClick } from "../../audio/uiSfx";
import LcdBackFooter from "./LcdBackFooter";
import { RowMarker } from "./LcdTabRow";
import { createMessageController } from "../resetFlow";

// "reset report" screens inside the Report (Figma nodes 1284:34967 confirm,
// 1284:35197 success, 1284:35390 error). Each one handles its own keys while it
// is on screen; B / Esc go back, modifiers are ignored.

const NAV_GAP_MS = 60;

function Title() {
  return <p className="lcd-label absolute left-[197.5px] top-[26px] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap">reset report</p>;
}

type Choice = 'no' | 'yes';
const CHOICES: Choice[] = ['no', 'yes'];

interface ResetConfirmProps {
  onCancel: () => void;
  // Starts the deletion; the parent leaves this screen when it settles.
  onConfirm: () => Promise<void>;
}

// "delete all history?" with a no / yes list. "no" is selected first.
export function ResetConfirm({ onCancel, onConfirm }: ResetConfirmProps) {
  const [selected, setSelected] = useState(0);
  const pending = useRef(false);
  const latest = useRef({ selected, onCancel, onConfirm });
  latest.current = { selected, onCancel, onConfirm };

  // Enter / click on a row: "no" is the same as cancelling, "yes" deletes (once).
  const choose = (index: number) => {
    if (pending.current) return;
    playClick({ minGapMs: NAV_GAP_MS });
    if (CHOICES[index] === 'no') { latest.current.onCancel(); return; }
    pending.current = true; // ignore all input until the parent moves on
    void latest.current.onConfirm();
  };
  const chooseRef = useRef(choose);
  chooseRef.current = choose;
  const cancel = () => {
    if (pending.current) return;
    playClick({ minGapMs: NAV_GAP_MS });
    latest.current.onCancel();
  };
  const cancelRef = useRef(cancel);
  cancelRef.current = cancel;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      if (key !== 'b' && key !== 'Escape' && key !== 'ArrowUp' && key !== 'ArrowDown' && key !== 'Enter') return;
      event.preventDefault();
      if (pending.current) return;
      if (key === 'b' || key === 'Escape') {
        if (!event.repeat) cancelRef.current();
      } else if (key === 'Enter') {
        if (!event.repeat) chooseRef.current(latest.current.selected);
      } else {
        playClick({ minGapMs: NAV_GAP_MS });
        setSelected((s) => (s + (key === 'ArrowDown' ? 1 : CHOICES.length - 1)) % CHOICES.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="absolute inset-0" data-mode="confirm">
      <Title />
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[230px] flex flex-col items-center gap-[20px]" data-reset-content>
        <div className="flex w-full flex-col items-center gap-[4px]">
          {/* padding-left = the trailing letter-spacing, so the visible text is centred */}
          <p className="lcd-coming-soon w-full whitespace-nowrap text-center pl-[1.92px]">delete all history?</p>
          <p className="lcd-report-sub w-full whitespace-nowrap text-center pl-[1.12px]">this cannot be undone</p>
        </div>
        <div className="flex w-[88px] flex-col gap-[4px]" role="list">
          {CHOICES.map((choice, i) => (
            <div
              key={choice}
              role="listitem"
              className="relative h-[24px] w-full cursor-default"
              data-row={choice}
              data-selected={selected === i || undefined}
              onClick={() => { setSelected(i); choose(i); }}
            >
              {selected === i && <RowMarker />}
              <p className="lcd-menu-text absolute left-1/2 top-[12px] -translate-x-1/2 -translate-y-1/2 pl-[1.44px]">{choice}</p>
            </div>
          ))}
        </div>
      </div>
      <LcdBackFooter onBack={cancel} />
    </div>
  );
}

interface ResetMessageProps {
  text: string;
  mode: 'success' | 'error';
  onDone: () => void;
}

// "history deleted": no footer, ignores all input and returns to the Report by
// itself after ~1.2 s. "could not delete": footer "B back"; only B / Esc (or the
// footer) go back to the Report, Enter and the arrows do nothing.
// The behaviour lives in resetFlow.ts.
export function ResetMessage({ text, mode, onDone }: ResetMessageProps) {
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const controller = useRef<ReturnType<typeof createMessageController> | null>(null);

  useEffect(() => {
    const c = createMessageController(mode, () => doneRef.current());
    controller.current = c;
    c.start();
    const onKeyDown = (event: KeyboardEvent) => {
      if (c.key(event)) {
        event.preventDefault();
        playClick({ minGapMs: NAV_GAP_MS });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      c.stop(); // unmounting: the auto-return can never fire afterwards
      window.removeEventListener('keydown', onKeyDown);
      controller.current = null;
    };
  }, [mode]);

  return (
    <div className="absolute inset-0" data-mode={mode}>
      <Title />
      <p className="lcd-coming-soon absolute left-[197.5px] top-[calc(50%+0.5px)] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap" data-message>{text}</p>
      {mode === 'error' && (
        <LcdBackFooter onBack={() => { if (controller.current?.click()) playClick({ minGapMs: NAV_GAP_MS }); }} />
      )}
    </div>
  );
}
