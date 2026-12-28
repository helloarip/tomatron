// "B back" footer shared by the LCD screens (menu, report, reset), centred on the LCD.
// The negative margins cancel the trailing letter-spacing of each word, so the gap
// is exactly 8px, the box is 67px and the visible text is exactly centred.
export default function LcdBackFooter({ onBack }: { onBack: () => void }) {
  return (
    <div className="absolute left-1/2 top-[275px] -translate-x-1/2 w-max">
      <button type="button" className="lcd-menu-text flex gap-[8px] cursor-pointer" onClick={onBack} aria-label="Back (B)" data-footer>
        <span className="-mr-[1.44px]">B</span><span className="-mr-[1.44px]">back</span>
      </button>
    </div>
  );
}
