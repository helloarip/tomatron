import { useEffect, useState } from "react";
import catSvgPaths from "./svg-wzz9nwbp5e";
import dogSvgPaths from "./svg-5xftbiagyh";
import pandaSvgPaths from "./svg-rmwa2sd3pf";
import rabbitSvgPaths from "./svg-hmvqe9v1ss";
import wolfSvgPaths from "./svg-rdgxyxj1cc";
import bearSvgPaths from "./svg-n54c8gyi0u";
import catSleepUrl from "../assets/figma/pet-cat-sleep.svg";

export type PetType = 'cat' | 'dog' | 'panda' | 'rabbit' | 'wolf' | 'bear';

interface PetsProps {
  showZ?: boolean;
  className?: string;
  petType?: PetType;
}

export default function Pets({ showZ = true, className = "", petType = 'cat' }: PetsProps) {
  return (
    <div className={className} data-name="Pets">
      <SleepingSprite petType={petType} />
      {showZ && <SleepZ animate />}
    </div>
  );
}

// "z" blocks above a sleeping pet. Positions follow the Figma "Animation Sleep"
// layer (node 1196:11631), expressed in this 160px layout. When `animate` is false the blocks freeze
// where they are (all four if it was never animated).
export function SleepZ({ animate }: { animate: boolean }) {
  const [visibleBlocks, setVisibleBlocks] = useState(animate ? 0 : 4);

  useEffect(() => {
    if (!animate) return;

    // Animate blocks appearing from bottom to top (index 3 -> 2 -> 1 -> 0)
    const interval = setInterval(() => {
      setVisibleBlocks((prev) => {
        if (prev >= 4) {
          return 1; // Reset to show only first block
        }
        return prev + 1;
      });
    }, 400); // Each block appears every 400ms

    return () => clearInterval(interval);
  }, [animate]);

  return (
    <div className="absolute contents left-[4px] top-[9px]" data-name="Animation Sleep">
      {/* Block 3 - Bottom (appears first) */}
      <div
        className="absolute bg-[#546942] left-[38.87px] size-[6px] top-[32px] transition-opacity duration-200"
        style={{ opacity: visibleBlocks >= 1 ? 1 : 0 }}
      />
      {/* Block 2 */}
      <div
        className="absolute bg-[#546942] left-[23.27px] size-[6px] top-[24px] transition-opacity duration-200"
        style={{ opacity: visibleBlocks >= 2 ? 1 : 0 }}
      />
      {/* Block 1 */}
      <div
        className="absolute bg-[#546942] left-[33.67px] size-[6px] top-[15px] transition-opacity duration-200"
        style={{ opacity: visibleBlocks >= 3 ? 1 : 0 }}
      />
      {/* Block 0 - Top (appears last) */}
      <div
        className="absolute bg-[#546942] left-[13.73px] size-[6px] top-[9px] transition-opacity duration-200"
        style={{ opacity: visibleBlocks >= 4 ? 1 : 0 }}
      />
    </div>
  );
}

// The original (sleeping) pixel-art sprite, 140x80 centred in its container.
export function SleepingSprite({ petType = 'cat' }: { petType?: PetType }) {
  if (petType === 'cat') {
    // Figma export of the sleeping cat (node 1196:11630).
    return (
      <div className="-translate-x-1/2 -translate-y-1/2 absolute h-[80px] left-1/2 top-1/2 w-[140px]" data-name="Vector">
        <img src={catSleepUrl} alt="" className="absolute block inset-0 size-full object-contain" draggable={false} />
      </div>
    );
  }

  // Select the appropriate SVG paths based on pet type
  const getSvgPath = () => {
    switch (petType) {
      case 'dog':
        return dogSvgPaths.p61ab000;
      case 'panda':
        return pandaSvgPaths.pd94c4f2;
      case 'rabbit':
        return rabbitSvgPaths.p11e96500;
      case 'wolf':
        return wolfSvgPaths.p2d7cc100;
      case 'bear':
        return bearSvgPaths.p3c260280;
      default:
        return catSvgPaths.p1b3be100;
    }
  };

  // Get viewBox based on pet type (different pets may have different dimensions)
  const getViewBox = () => {
    switch (petType) {
      case 'dog':
        return "0 0 141 80";
      case 'panda':
        return "0 0 131 80";
      case 'rabbit':
        return "0 0 104 72";
      case 'wolf':
        return "0 0 135 72";
      case 'bear':
        return "0 0 147 72";
      default:
        return "0 0 140 80";
    }
  };

  return (
      <div className="-translate-x-1/2 -translate-y-1/2 absolute h-[80px] left-1/2 top-1/2 w-[140px]" data-name="Vector">
        <svg className="absolute block size-full" fill="none" preserveAspectRatio="xMidYMid meet" viewBox={getViewBox()}>
          {petType === 'bear' ? (
            <g id="Vector">
              <path d={bearSvgPaths.pd523600} fill="#546942" />
              <path d={bearSvgPaths.p12fbc600} fill="#546942" />
              <path d={bearSvgPaths.p31ee5300} fill="var(--fill-0, #546942)" />
            </g>
          ) : petType === 'panda' ? (
            <g id="Vector">
              <path d={pandaSvgPaths.p16ca8980} fill="var(--fill-0, #546942)" />
              <path d={pandaSvgPaths.p1fa05100} fill="var(--fill-0, #546942)" />
              <path d={pandaSvgPaths.p1fbede00} fill="var(--fill-0, #546942)" />
              <path d={pandaSvgPaths.p249adb00} fill="var(--fill-0, #546942)" />
              <path d={pandaSvgPaths.p2b6acf00} fill="var(--fill-0, #546942)" />
              <path d={pandaSvgPaths.p2d57eb80} fill="var(--fill-0, #546942)" />
              <path d={pandaSvgPaths.p33af0380} fill="var(--fill-0, #546942)" />
              <path d={pandaSvgPaths.p3828ed00} fill="var(--fill-0, #546942)" />
              <path d={pandaSvgPaths.p3ce8f300} fill="var(--fill-0, #546942)" />
              <path d={pandaSvgPaths.p3dbe1080} fill="var(--fill-0, #546942)" />
              <path d={pandaSvgPaths.pa5d7900} fill="var(--fill-0, #546942)" />
              <path d={pandaSvgPaths.pb0d4f80} fill="var(--fill-0, #546942)" />
            </g>
          ) : petType === 'wolf' ? (
            <g id="Vector">
              <path d={wolfSvgPaths.p13832ff0} fill="var(--fill-0, #546942)" />
              <path d={wolfSvgPaths.p17e85580} fill="var(--fill-0, #546942)" />
              <path d={wolfSvgPaths.p24f7f200} fill="var(--fill-0, #546942)" />
              <path d={wolfSvgPaths.p293ce980} fill="var(--fill-0, #546942)" />
              <path d={wolfSvgPaths.p2c424ef2} fill="var(--fill-0, #546942)" />
              <path d={wolfSvgPaths.p30ba2400} fill="var(--fill-0, #546942)" />
              <path d={wolfSvgPaths.p341e7e80} fill="var(--fill-0, #546942)" />
              <path d={wolfSvgPaths.p9eeff00} fill="var(--fill-0, #546942)" />
              <path d={wolfSvgPaths.pa80e100} fill="var(--fill-0, #546942)" />
              <path d={wolfSvgPaths.ped9dd00} fill="var(--fill-0, #546942)" />
            </g>
          ) : petType === 'rabbit' ? (
            <g id="Vector">
              <path d={rabbitSvgPaths.p20a9d000} fill="#546942" />
              <path d={rabbitSvgPaths.p237a8200} fill="#546942" />
              <path d={rabbitSvgPaths.p12e01500} fill="#546942" />
              <path d={rabbitSvgPaths.p3b684c80} fill="#546942" />
              <path d={rabbitSvgPaths.p14028780} fill="#546942" />
              <path d={rabbitSvgPaths.p2555480} fill="#546942" />
              <path d={rabbitSvgPaths.p134b2780} fill="#546942" />
              <path d={rabbitSvgPaths.p2cd44800} fill="#546942" />
              <path d={rabbitSvgPaths.p3b55bd00} fill="#546942" />
              <path d={rabbitSvgPaths.p67c5d80} fill="#546942" />
              <path d={rabbitSvgPaths.p3e08db00} fill="#546942" />
              <path d={rabbitSvgPaths.p118a2780} fill="#546942" />
              <path d={rabbitSvgPaths.p32b97a80} fill="#546942" />
              <path d={rabbitSvgPaths.p39408300} fill="#546942" />
              <path d={rabbitSvgPaths.p1b146680} fill="#546942" />
              <path d={rabbitSvgPaths.p17256d00} fill="#546942" />
              <path d={rabbitSvgPaths.p214b2900} fill="#546942" />
              <path d={rabbitSvgPaths.p116b0a80} fill="#546942" />
              <path d={rabbitSvgPaths.p129935f0} fill="#546942" />
              <path d={rabbitSvgPaths.p2c76a880} fill="#546942" />
              <path d={rabbitSvgPaths.p2493ea00} fill="#546942" />
              <path d={rabbitSvgPaths.p1c79bd40} fill="#546942" />
              <path d={rabbitSvgPaths.p4ffa100} fill="#546942" />
              <path d={rabbitSvgPaths.p30d1c040} fill="var(--fill-0, #546942)" />
              <path d={rabbitSvgPaths.p1e313000} fill="#546942" />
              <path d={rabbitSvgPaths.p37b88800} fill="#546942" />
              <path d={rabbitSvgPaths.p1ecf800} fill="var(--fill-0, #546942)" />
            </g>
          ) : (
            <path d={getSvgPath()} fill="var(--fill-0, #546942)" id="Vector" />
          )}
        </svg>
      </div>
  );
}
