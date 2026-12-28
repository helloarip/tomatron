import type { ReactNode } from "react";
import caretLeftIcon from "../../assets/figma/caret-left.svg";
import caretRightIcon from "../../assets/figma/caret-right.svg";
import rowCaretIcon from "../../assets/figma/caret-row.svg";

// "‹ name ›" tab switcher shared by the menu and the report: 231 × 22 with the
// carets at fixed positions and the name centred between them, so they don't
// move when the name changes.
export function CaretButton({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={(event) => { event.stopPropagation(); onClick(); }}
      className="block size-[20px] shrink-0 cursor-pointer"
    >
      <img src={icon} alt="" className="block size-[20px]" draggable={false} />
    </button>
  );
}

interface LcdTabRowProps {
  name: string;
  onSwitch: (delta: number) => void;
  selected?: boolean;
  onClick?: () => void;
  marker?: ReactNode;
}

export default function LcdTabRow({ name, onSwitch, selected, onClick, marker }: LcdTabRowProps) {
  return (
    <div
      className="absolute left-[82px] top-[39px] w-[231px] h-[22px] cursor-default"
      data-row="tab"
      data-selected={selected || undefined}
      onClick={onClick}
    >
      {marker}
      <span className="absolute left-[24px] top-[1px]"><CaretButton icon={caretLeftIcon} label="Previous tab" onClick={() => onSwitch(-1)} /></span>
      <p className="lcd-menu-text absolute left-[115.5px] top-[11px] -translate-x-1/2 -translate-y-1/2" data-tab-name>{name}</p>
      <span className="absolute left-[187px] top-[1px]"><CaretButton icon={caretRightIcon} label="Next tab" onClick={() => onSwitch(1)} /></span>
    </div>
  );
}

// The ▶ selection marker shown at the far left of the selected row (menu rows, reset list).
export function RowMarker({ left = 0 }: { left?: number }) {
  return <img src={rowCaretIcon} alt="" className="absolute top-1/2 -translate-y-1/2 size-[20px]" style={{ left }} draggable={false} data-row-marker />;
}
