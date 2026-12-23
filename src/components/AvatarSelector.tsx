import type { CSSProperties } from 'react';
import { ChevronLeft, ChevronRight, Dices } from 'lucide-react';
import {
  AVATAR_COLORS,
  AVATAR_EYES_COUNT,
  AVATAR_MOUTHS_COUNT,
} from '../shared/constants';
import type { AvatarConfig } from '../shared/types';

interface CartoonAvatarProps {
  avatar: AvatarConfig;
  size?: number;
  className?: string;
  muted?: boolean;
  idleBlink?: boolean;
  blinkDelay?: number;
  blinkDuration?: number;
}

function renderEyes(variant: number) {
  const idx = ((variant % AVATAR_EYES_COUNT) + AVATAR_EYES_COUNT) % AVATAR_EYES_COUNT;
  switch (idx) {
    case 0: // Classic round happy dots
      return (
        <>
          <circle cx="34" cy="40" r="5" fill="#1B2430" />
          <circle cx="66" cy="40" r="5" fill="#1B2430" />
          <circle cx="35.6" cy="38.2" r="1.6" fill="#FFFFFF" />
          <circle cx="67.6" cy="38.2" r="1.6" fill="#FFFFFF" />
        </>
      );
    case 1: // Big cartoon whites
      return (
        <>
          <circle cx="35" cy="40" r="9" fill="#FFFFFF" stroke="#1B2430" strokeWidth="2.8" />
          <circle cx="65" cy="40" r="9" fill="#FFFFFF" stroke="#1B2430" strokeWidth="2.8" />
          <circle cx="37" cy="40" r="4" fill="#1B2430" />
          <circle cx="67" cy="40" r="4" fill="#1B2430" />
        </>
      );
    case 2: // Wink
      return (
        <>
          <circle cx="34" cy="41" r="5.2" fill="#1B2430" />
          <circle cx="35.8" cy="39.2" r="1.6" fill="#FFFFFF" />
          <path d="M58 41 Q66 33 74 41" fill="none" stroke="#1B2430" strokeWidth="4" strokeLinecap="round" />
        </>
      );
    case 3: // Sleepy / cool half-closed
      return (
        <>
          <path d="M26 42 Q34 36 42 42" fill="none" stroke="#1B2430" strokeWidth="4" strokeLinecap="round" />
          <path d="M58 42 Q66 36 74 42" fill="none" stroke="#1B2430" strokeWidth="4" strokeLinecap="round" />
        </>
      );
    case 4: // Sunglasses
      return (
        <>
          <rect x="20" y="33" width="24" height="16" rx="4" fill="#1B2430" />
          <rect x="56" y="33" width="24" height="16" rx="4" fill="#1B2430" />
          <path d="M44 39 L56 39" stroke="#1B2430" strokeWidth="4" />
          <path d="M25 38 L31 38" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.65" />
          <path d="M61 38 L67 38" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.65" />
        </>
      );
    case 5: // Determined eyebrows
      return (
        <>
          <circle cx="35" cy="43" r="4.8" fill="#1B2430" />
          <circle cx="65" cy="43" r="4.8" fill="#1B2430" />
          <path d="M26 32 L42 36" stroke="#1B2430" strokeWidth="3.6" strokeLinecap="round" />
          <path d="M74 32 L58 36" stroke="#1B2430" strokeWidth="3.6" strokeLinecap="round" />
        </>
      );
    case 6: // Surprised wide eyes
      return (
        <>
          <circle cx="34" cy="39" r="8.5" fill="#FFFFFF" stroke="#1B2430" strokeWidth="2.8" />
          <circle cx="66" cy="39" r="8.5" fill="#FFFFFF" stroke="#1B2430" strokeWidth="2.8" />
          <circle cx="34" cy="39" r="2.8" fill="#1B2430" />
          <circle cx="66" cy="39" r="2.8" fill="#1B2430" />
        </>
      );
    default: // Happy curved arcs
      return (
        <>
          <path d="M26 42 Q34 31 42 42" fill="none" stroke="#1B2430" strokeWidth="4" strokeLinecap="round" />
          <path d="M58 42 Q66 31 74 42" fill="none" stroke="#1B2430" strokeWidth="4" strokeLinecap="round" />
        </>
      );
  }
}

function renderMouth(variant: number) {
  const idx = ((variant % AVATAR_MOUTHS_COUNT) + AVATAR_MOUTHS_COUNT) % AVATAR_MOUTHS_COUNT;
  switch (idx) {
    case 0: // Big smile
      return (
        <path
          d="M32 60 Q50 78 68 60"
          fill="none"
          stroke="#1B2430"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
      );
    case 1: // Open grin with tongue
      return (
        <>
          <path d="M30 58 Q50 82 70 58 Z" fill="#1B2430" stroke="#1B2430" strokeWidth="2" strokeLinejoin="round" />
          <path d="M40 69 Q50 63 60 69 Q50 77 40 69 Z" fill="#F43F5E" />
        </>
      );
    case 2: // Silly tongue out
      return (
        <>
          <path d="M34 62 Q50 72 66 62" fill="none" stroke="#1B2430" strokeWidth="4" strokeLinecap="round" />
          <path d="M45 66 L45 75 Q50 80 55 75 L55 66" fill="#F43F5E" stroke="#1B2430" strokeWidth="2.4" />
        </>
      );
    case 3: // Flat smirk
      return (
        <path d="M36 65 Q52 67 66 60" fill="none" stroke="#1B2430" strokeWidth="4" strokeLinecap="round" />
      );
    case 4: // Cute "o"
      return <circle cx="50" cy="66" r="6.5" fill="#1B2430" />;
    case 5: // Wavy squiggle
      return (
        <path
          d="M32 66 Q38 59 44 66 T56 66 T68 66"
          fill="none"
          stroke="#1B2430"
          strokeWidth="3.8"
          strokeLinecap="round"
        />
      );
    case 6: // Tooth smile
      return (
        <>
          <rect x="33" y="59" width="34" height="14" rx="7" fill="#FFFFFF" stroke="#1B2430" strokeWidth="3.2" />
          <line x1="34" y1="66" x2="66" y2="66" stroke="#1B2430" strokeWidth="2" />
          <line x1="44" y1="59" x2="44" y2="73" stroke="#1B2430" strokeWidth="2" />
          <line x1="56" y1="59" x2="56" y2="73" stroke="#1B2430" strokeWidth="2" />
        </>
      );
    default: // Cat smile :3
      return (
        <path
          d="M34 62 Q42 73 50 63 Q58 73 66 62"
          fill="none"
          stroke="#1B2430"
          strokeWidth="3.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
  }
}

function renderBlinkEyelids(variant: number, color: string, delay: number, duration: number) {
  const idx = ((variant % AVATAR_EYES_COUNT) + AVATAR_EYES_COUNT) % AVATAR_EYES_COUNT;
  const style = {
    '--sk-blink-delay': `${delay}s`,
    '--sk-blink-dur': `${duration}s`,
  } as CSSProperties;

  if (idx === 0) {
    return (
      <g className="sk-blink-lid" style={style}>
        <circle cx="34" cy="40" r="6.2" fill={color} />
        <circle cx="66" cy="40" r="6.2" fill={color} />
        <path d="M28 41 Q34 45 40 41" fill="none" stroke="#1B2430" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M60 41 Q66 45 72 41" fill="none" stroke="#1B2430" strokeWidth="3.2" strokeLinecap="round" />
      </g>
    );
  }
  if (idx === 1 || idx === 6) {
    const cxL = idx === 1 ? 35 : 34;
    const cxR = idx === 1 ? 65 : 66;
    const cy = idx === 1 ? 40 : 39;
    const r = idx === 1 ? 10.6 : 10.2;
    return (
      <g className="sk-blink-lid" style={style}>
        <circle cx={cxL} cy={cy} r={r} fill={color} />
        <circle cx={cxR} cy={cy} r={r} fill={color} />
        <path d={`M${cxL - 7} ${cy + 1} Q${cxL} ${cy + 6} ${cxL + 7} ${cy + 1}`} fill="none" stroke="#1B2430" strokeWidth="3.2" strokeLinecap="round" />
        <path d={`M${cxR - 7} ${cy + 1} Q${cxR} ${cy + 6} ${cxR + 7} ${cy + 1}`} fill="none" stroke="#1B2430" strokeWidth="3.2" strokeLinecap="round" />
      </g>
    );
  }
  if (idx === 5) {
    return (
      <g className="sk-blink-lid" style={style}>
        <circle cx="35" cy="43" r="6" fill={color} />
        <circle cx="65" cy="43" r="6" fill={color} />
        <path d="M29 43 L41 44" stroke="#1B2430" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M59 44 L71 43" stroke="#1B2430" strokeWidth="3.2" strokeLinecap="round" />
      </g>
    );
  }
  return null;
}

export function CartoonAvatar({
  avatar,
  size = 40,
  className = '',
  muted = false,
  idleBlink = false,
  blinkDelay = 0,
  blinkDuration = 5.2,
}: CartoonAvatarProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={`shrink-0 select-none ${muted ? 'opacity-45' : ''} ${className}`}
      aria-hidden="true"
    >
      <circle cx="50" cy="50" r="46" fill={avatar.color} stroke="#1B2430" strokeWidth="4.8" />
      {/* Subtle lower shading crescent for rounded volume */}
      <path d="M12 62 A42 42 0 0 0 88 62 A44 40 0 0 1 12 62 Z" fill="#1B2430" opacity="0.13" />
      {/* Subtle cartoon specular highlight */}
      <ellipse cx="32" cy="22" rx="14" ry="7" transform="rotate(-24 32 22)" fill="#FFFFFF" opacity="0.28" />
      {/* Rosy cheeks */}
      <circle cx="23" cy="56" r="6" fill="#FFFFFF" opacity="0.26" />
      <circle cx="77" cy="56" r="6" fill="#FFFFFF" opacity="0.26" />
      {renderEyes(avatar.eyes)}
      {idleBlink ? renderBlinkEyelids(avatar.eyes, avatar.color, blinkDelay, blinkDuration) : null}
      {renderMouth(avatar.mouth)}
    </svg>
  );
}

interface AvatarSelectorProps {
  value: AvatarConfig;
  onChange: (next: AvatarConfig) => void;
}

export function AvatarSelector({ value, onChange }: AvatarSelectorProps) {
  const colorIdx = Math.max(
    0,
    AVATAR_COLORS.findIndex((c) => c.toUpperCase() === value.color.toUpperCase())
  );

  const cycleColor = (delta: number) => {
    const nextIdx = (colorIdx + delta + AVATAR_COLORS.length) % AVATAR_COLORS.length;
    onChange({ ...value, color: AVATAR_COLORS[nextIdx] });
  };

  const cycleEyes = (delta: number) => {
    const next = (value.eyes + delta + AVATAR_EYES_COUNT) % AVATAR_EYES_COUNT;
    onChange({ ...value, eyes: next });
  };

  const cycleMouth = (delta: number) => {
    const next = (value.mouth + delta + AVATAR_MOUTHS_COUNT) % AVATAR_MOUTHS_COUNT;
    onChange({ ...value, mouth: next });
  };

  const randomize = () => {
    onChange({
      color: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
      eyes: Math.floor(Math.random() * AVATAR_EYES_COUNT),
      mouth: Math.floor(Math.random() * AVATAR_MOUTHS_COUNT),
    });
  };

  const arrowBtnClass =
    'w-9 h-9 rounded-[6px] bg-white border border-[#BAC7DA] border-b-[3px] border-b-[#9FB1CB] hover:bg-[#EAF3FF] hover:border-[#6EA8F8] hover:border-b-[#2D86F7] active:translate-y-[1px] active:border-b-[2px] text-[#1B2430] flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D86F7]';

  return (
    <div className="bg-[#EFF4FB] border-2 border-[#CAD6E6] rounded-[8px] p-2.5 sm:p-3 flex flex-col items-center gap-2">
      {/* Top row: label + randomize dice button (zero overlap on any viewport) */}
      <div className="w-full flex items-center justify-between px-0.5">
        <span className="text-xs font-bold text-[#42526A] select-none">Your avatar</span>
        <button
          type="button"
          onClick={randomize}
          title="Randomize avatar"
          aria-label="Randomize avatar"
          className="group h-8 px-2.5 rounded-[6px] bg-white border border-[#BAC7DA] border-b-[3px] border-b-[#9FB1CB] hover:bg-[#FEF3C7] hover:border-[#F59E0B] hover:border-b-[#D97706] active:translate-y-[1px] active:border-b-[2px] text-[#1B2430] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D86F7]"
        >
          <Dices className="w-3.5 h-3.5 transition-transform duration-150 group-hover:rotate-12" />
          <span>Random</span>
        </button>
      </div>

      {/* Main customizer stage */}
      <div className="flex items-center justify-center gap-2 sm:gap-3.5 w-full pb-0.5">
        {/* Left cycling arrows */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-1">
            <span className="hidden min-[360px]:inline w-9 text-right text-[11px] font-bold text-[#526074] select-none">
              Eyes
            </span>
            <button
              type="button"
              onClick={() => cycleEyes(-1)}
              aria-label="Previous eyes"
              title="Previous eyes"
              className={arrowBtnClass}
            >
              <ChevronLeft className="w-4 h-4 stroke-[2.6]" />
            </button>
          </div>
          <div className="flex items-center gap-1">
            <span className="hidden min-[360px]:inline w-9 text-right text-[11px] font-bold text-[#526074] select-none">
              Mouth
            </span>
            <button
              type="button"
              onClick={() => cycleMouth(-1)}
              aria-label="Previous mouth"
              title="Previous mouth"
              className={arrowBtnClass}
            >
              <ChevronLeft className="w-4 h-4 stroke-[2.6]" />
            </button>
          </div>
          <div className="flex items-center gap-1">
            <span className="hidden min-[360px]:inline w-9 text-right text-[11px] font-bold text-[#526074] select-none">
              Color
            </span>
            <button
              type="button"
              onClick={() => cycleColor(-1)}
              aria-label="Previous color"
              title="Previous color"
              className={arrowBtnClass}
            >
              <ChevronLeft className="w-4 h-4 stroke-[2.6]" />
            </button>
          </div>
        </div>

        {/* Avatar Preview Pedestal */}
        <div className="relative flex items-center justify-center w-[96px] h-[96px] sm:w-[110px] sm:h-[110px] rounded-full bg-white border-2 border-[#D4DFEE] shadow-[inset_0_3px_8px_rgba(27,36,48,0.06)] shrink-0">
          <CartoonAvatar
            key={`${value.color}-${value.eyes}-${value.mouth}`}
            avatar={value}
            size={92}
            className="w-[82px] h-[82px] sm:w-[94px] sm:h-[94px] animate-sk-pop"
          />
        </div>

        {/* Right cycling arrows */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => cycleEyes(1)}
              aria-label="Next eyes"
              title="Next eyes"
              className={arrowBtnClass}
            >
              <ChevronRight className="w-4 h-4 stroke-[2.6]" />
            </button>
            <span className="hidden min-[360px]:inline w-9 text-left text-[11px] font-semibold font-mono-tabular text-[#64748B] select-none">
              {((value.eyes % AVATAR_EYES_COUNT) + AVATAR_EYES_COUNT) % AVATAR_EYES_COUNT + 1}/{AVATAR_EYES_COUNT}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => cycleMouth(1)}
              aria-label="Next mouth"
              title="Next mouth"
              className={arrowBtnClass}
            >
              <ChevronRight className="w-4 h-4 stroke-[2.6]" />
            </button>
            <span className="hidden min-[360px]:inline w-9 text-left text-[11px] font-semibold font-mono-tabular text-[#64748B] select-none">
              {((value.mouth % AVATAR_MOUTHS_COUNT) + AVATAR_MOUTHS_COUNT) % AVATAR_MOUTHS_COUNT + 1}/{AVATAR_MOUTHS_COUNT}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => cycleColor(1)}
              aria-label="Next color"
              title="Next color"
              className={arrowBtnClass}
            >
              <ChevronRight className="w-4 h-4 stroke-[2.6]" />
            </button>
            <span className="hidden min-[360px]:inline w-9 text-left text-[11px] font-semibold font-mono-tabular text-[#64748B] select-none">
              {colorIdx + 1}/{AVATAR_COLORS.length}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
