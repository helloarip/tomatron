import svgPaths from "./svg-9x2hfoe79u";
type CalendarButtonText2Props = {
  text: string;
};

function CalendarButtonText2({ text }: CalendarButtonText2Props) {
  return (
    <div className="bg-[rgba(255,255,255,0)] content-stretch flex h-[46px] items-center justify-center p-[8px] relative rounded-[99px] shrink-0 w-[81px]">
      <div aria-hidden="true" className="absolute border border-[#ebebeb] border-solid inset-0 pointer-events-none rounded-[99px]" />
      <div className="flex flex-col font-['Geist:Regular',sans-serif] font-normal justify-center leading-[0] relative shrink-0 text-[#999] text-[18px] text-center whitespace-nowrap">
        <p className="leading-[1.4]">{text}</p>
      </div>
    </div>
  );
}
type CalendarButtonText1Props = {
  text: string;
};

function CalendarButtonText1({ text }: CalendarButtonText1Props) {
  return (
    <div className="bg-[rgba(255,255,255,0)] content-stretch flex h-[46px] items-center justify-center p-[8px] relative rounded-[99px] shrink-0">
      <div aria-hidden="true" className="absolute border border-[#ebebeb] border-solid inset-0 pointer-events-none rounded-[99px]" />
      <div className="flex flex-col font-['Geist:Regular',sans-serif] font-normal justify-center leading-[0] relative shrink-0 text-[#999] text-[18px] text-center w-[30px]">
        <p className="leading-[1.4] whitespace-pre-wrap">{text}</p>
      </div>
    </div>
  );
}
type CalendarButtonTextProps = {
  text: string;
};

function CalendarButtonText({ text }: CalendarButtonTextProps) {
  return (
    <div className="bg-[#454545] content-stretch flex h-[46px] items-center justify-center p-[8px] relative rounded-[99px] shrink-0">
      <div className="flex flex-col font-['Geist:Regular',sans-serif] font-normal justify-center leading-[0] relative shrink-0 text-[#f5f5f5] text-[18px] text-center w-[30px]">
        <p className="leading-[1.4] whitespace-pre-wrap">{text}</p>
      </div>
    </div>
  );
}
type ButtonTextProps = {
  text: string;
};

function ButtonText({ text }: ButtonTextProps) {
  return (
    <div className="content-stretch flex items-center relative rounded-[32px] shrink-0 w-full">
      <div className="flex flex-[1_0_0] flex-col font-['Geist:Medium',sans-serif] font-medium justify-center leading-[0] min-h-px min-w-px relative text-[#999] text-[14px]">
        <p className="leading-[22px] whitespace-pre-wrap">{text}</p>
      </div>
    </div>
  );
}

function Tooltip() {
  return (
    <div className="-translate-y-1/2 absolute content-stretch flex flex-col items-center right-[-10px] rounded-[8px] shadow-[0px_16px_32px_0px_rgba(12,12,13,0.1),0px_4px_4px_0px_rgba(12,12,13,0.05)] top-1/2">
      <div className="bg-white relative rounded-[999px] shrink-0 size-[20px]" data-name="Icon - Button">
        <div className="flex flex-row items-center justify-center overflow-clip rounded-[inherit] size-full">
          <div className="content-stretch flex items-center justify-center p-[4px] size-full" />
        </div>
        <div aria-hidden="true" className="absolute border-4 border-solid border-white inset-0 pointer-events-none rounded-[999px]" />
      </div>
    </div>
  );
}

export default function Popup() {
  return (
    <div className="backdrop-blur-[28px] bg-[#f9f9f9] content-stretch flex flex-col items-start p-[8px] relative rounded-[24px] size-full" data-name="Popup">
      <div aria-hidden="true" className="absolute border border-solid border-white inset-0 pointer-events-none rounded-[24px] shadow-[0px_1px_4px_0px_rgba(12,12,13,0.05)]" />
      <div className="content-stretch flex items-start relative shrink-0 w-full" data-name="Content">
        <div className="flex-[1_0_0] min-h-px min-w-px relative" data-name="Table">
          <div className="flex flex-col items-center size-full">
            <div className="content-stretch flex flex-col gap-[20px] items-center p-[16px] relative w-full">
              <div className="content-stretch flex gap-[6px] items-center relative shrink-0 w-full" data-name="Top Menu">
                <div className="flex flex-[1_0_0] flex-col font-['Geist:Medium',sans-serif] font-medium justify-center leading-[0] min-h-px min-w-px relative text-[#262626] text-[20px]">
                  <p className="leading-[1.2] whitespace-pre-wrap">Settings</p>
                </div>
                <div className="relative shrink-0 size-[24px]" data-name="X">
                  <svg className="absolute block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 24 24">
                    <g id="X">
                      <path d={svgPaths.p5ff8500} fill="var(--fill-0, #262626)" id="Vector" />
                    </g>
                  </svg>
                </div>
              </div>
              <div className="content-stretch flex gap-[12px] items-center justify-center relative shrink-0 w-full">
                <div className="relative shrink-0 size-[20px]" data-name="SpeakerSimpleHigh">
                  <svg className="absolute block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 20 20">
                    <g id="SpeakerSimpleHigh">
                      <path d={svgPaths.p11f14f00} fill="var(--fill-0, #454545)" id="Vector" />
                    </g>
                  </svg>
                </div>
                <div className="bg-[#ebebeb] content-stretch flex flex-[1_0_0] flex-col h-[12px] items-center justify-center min-h-px min-w-px relative rounded-[999px]" data-name="Progress bar">
                  <div className="content-stretch flex h-[8px] items-center relative shrink-0 w-full" data-name="Base Slider">
                    <div className="bg-[#454545] content-stretch flex flex-[1_0_0] flex-col h-[12px] items-start min-h-px min-w-px relative rounded-[999px]" data-name="Bar">
                      <Tooltip />
                    </div>
                  </div>
                </div>
              </div>
              <div className="content-stretch flex flex-col gap-[20px] items-start relative shrink-0 w-full">
                <div className="content-stretch flex flex-col gap-[12px] items-start relative shrink-0 w-full" data-name="Container">
                  <ButtonText text="Length Options" />
                  <div className="content-stretch flex items-center justify-between relative shrink-0 w-full" data-name="Row">
                    <div className="bg-[rgba(255,255,255,0)] content-stretch flex h-[46px] items-center justify-center p-[8px] relative rounded-[99px] shrink-0" data-name="Calendar Button">
                      <div aria-hidden="true" className="absolute border border-[#ebebeb] border-solid inset-0 pointer-events-none rounded-[99px]" />
                      <div className="flex flex-col font-['Geist:Regular',sans-serif] font-normal justify-center leading-[0] relative shrink-0 text-[#262626] text-[18px] text-center w-[30px]">
                        <p className="leading-[1.4] whitespace-pre-wrap">10</p>
                      </div>
                    </div>
                    <CalendarButtonText text="25" />
                    <CalendarButtonText1 text="60" />
                    <CalendarButtonText1 text="90" />
                    <CalendarButtonText1 text="120" />
                  </div>
                </div>
                <div className="content-stretch flex flex-col gap-[12px] items-start relative shrink-0 w-full" data-name="Container">
                  <ButtonText text="Break Length" />
                  <div className="content-stretch flex items-center justify-between relative shrink-0 w-full" data-name="Row">
                    <CalendarButtonText text="5" />
                    <CalendarButtonText1 text="10" />
                    <CalendarButtonText1 text="15" />
                    <CalendarButtonText1 text="30" />
                    <CalendarButtonText1 text="60" />
                  </div>
                </div>
                <div className="content-stretch flex flex-col gap-[12px] items-start relative shrink-0 w-full" data-name="Container">
                  <div className="content-stretch flex font-['Geist:Medium',sans-serif] font-medium gap-[12px] items-center leading-[0] relative rounded-[32px] shrink-0 text-[14px] w-full" data-name="Button">
                    <div className="flex flex-[1_0_0] flex-col justify-center min-h-px min-w-px relative text-[#999]">
                      <p className="leading-[22px] whitespace-pre-wrap">Session Goal</p>
                    </div>
                    <div className="flex flex-col justify-center relative shrink-0 text-[#454545] whitespace-nowrap">
                      <p className="leading-[22px]">2</p>
                    </div>
                  </div>
                  <div className="bg-[#ebebeb] h-[12px] relative rounded-[999px] shrink-0 w-full" data-name="Progress bar">
                    <div className="flex flex-col items-center justify-center size-full">
                      <div className="content-stretch flex flex-col items-center justify-center pr-[216px] relative size-full">
                        <div className="content-stretch flex h-[8px] items-center relative shrink-0 w-full" data-name="Base Slider">
                          <div className="bg-[#454545] content-stretch flex flex-[1_0_0] flex-col h-[12px] items-start min-h-px min-w-px relative rounded-[999px]" data-name="Bar">
                            <Tooltip />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="content-stretch flex flex-col gap-[12px] items-start relative shrink-0 w-full" data-name="Container">
                  <ButtonText text="Pets" />
                  <div className="content-center flex flex-wrap gap-[8px] items-center relative shrink-0 w-full" data-name="Row">
                    <div className="bg-[#454545] content-stretch flex h-[46px] items-center justify-center p-[8px] relative rounded-[99px] shrink-0 w-[81px]" data-name="Calendar Button">
                      <div className="flex flex-col font-['Geist:Regular',sans-serif] font-normal justify-center leading-[0] relative shrink-0 text-[#f5f5f5] text-[18px] text-center whitespace-nowrap">
                        <p className="leading-[1.4]">CAT</p>
                      </div>
                    </div>
                    <CalendarButtonText2 text="DOG" />
                    <CalendarButtonText2 text="PANDA" />
                    <CalendarButtonText2 text="KOALA" />
                    <CalendarButtonText2 text="WOLF" />
                    <CalendarButtonText2 text="BEAR" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="relative shrink-0 w-full" data-name="Button">
        <div className="flex flex-row items-center justify-end size-full">
          <div className="content-stretch flex items-center justify-end pb-[8px] pt-[24px] px-[8px] relative w-full">
            <div className="content-stretch flex gap-[12px] items-center relative shrink-0 w-[173px]">
              <div className="bg-gradient-to-b flex-[1_0_0] from-[#f4f4f4] from-[9.375%] min-h-px min-w-px relative rounded-[32px] to-white" data-name="Button">
                <div className="flex flex-row items-center justify-center overflow-clip rounded-[inherit] size-full">
                  <div className="content-stretch flex items-center justify-center px-[12px] py-[8px] relative w-full">
                    <div className="content-stretch flex items-center justify-center px-[4px] relative shrink-0" data-name="text">
                      <div className="flex flex-col font-['Geist:Regular',sans-serif] font-normal justify-center leading-[0] relative shrink-0 text-[#404040] text-[14px] uppercase whitespace-nowrap">
                        <p className="leading-[22px]">Cancel</p>
                      </div>
                    </div>
                  </div>
                </div>
                <div aria-hidden="true" className="absolute border-[1.5px] border-solid border-white inset-0 pointer-events-none rounded-[32px] shadow-[0px_0px_0px_2px_rgba(231,231,231,0.6),0px_4px_7px_-5px_rgba(0,0,0,0.12)]" />
              </div>
              <div className="bg-[#454545] flex-[1_0_0] min-h-px min-w-px relative rounded-[24px]" data-name="Buttons">
                <div className="flex flex-row items-center justify-center overflow-clip rounded-[inherit] size-full">
                  <div className="content-stretch flex gap-[4px] items-center justify-center px-[12px] py-[8px] relative w-full">
                    <div className="content-stretch flex items-center justify-center px-[4px] relative shrink-0" data-name="text">
                      <div className="flex flex-col font-['Geist:Regular',sans-serif] font-normal justify-center leading-[0] relative shrink-0 text-[14px] text-white uppercase whitespace-nowrap">
                        <p className="leading-[22px]">Apply</p>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="absolute inset-0 pointer-events-none rounded-[inherit] shadow-[inset_4px_-4px_4px_0px_rgba(0,0,0,0.2),inset_-4px_4px_4px_0px_rgba(255,255,255,0.1)]" />
                <div aria-hidden="true" className="absolute border-[#2a2729] border-[1.5px] border-solid inset-0 pointer-events-none rounded-[24px]" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}