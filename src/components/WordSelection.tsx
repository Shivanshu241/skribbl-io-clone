import { Clock } from 'lucide-react';
import type { PlayerPublic } from '../shared/types';
import { CartoonAvatar } from './AvatarSelector';

interface WordSelectionProps {
  isDrawer: boolean;
  drawer?: PlayerPublic;
  choices: string[];
  timer: number;
  onSelectWord: (word: string) => void;
}

export function WordSelection({
  isDrawer,
  drawer,
  choices,
  timer,
  onSelectWord,
}: WordSelectionProps) {
  if (isDrawer) {
    return (
      <div className="text-center space-y-2.5 sm:space-y-4 max-w-xl w-full max-h-full overflow-y-auto ink-scroll px-2 sm:px-4 py-2 animate-sk-pop">
        <div className="space-y-1">
          <h2 className="font-display text-xl sm:text-3xl font-bold text-white drop-shadow-[0_2px_0_rgba(12,24,46,0.55)]">
            Choose a word!
          </h2>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-xs sm:text-sm font-mono-tabular font-bold text-white">
            <Clock className="w-3.5 h-3.5 text-[#FEF08A]" aria-hidden="true" />
            <span>Auto-pick in {timer}s</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          {choices.map((word) => (
            <button
              key={word}
              type="button"
              onClick={() => onSelectWord(word)}
              disabled={timer <= 0}
              className="sk-tool-btn px-4 sm:px-5 py-2 sm:py-3 min-w-[104px] sm:min-w-[132px] rounded-[9px] bg-white hover:bg-[#FEF08A] text-[#1B2430] border-2 border-[#1B2430] border-b-[4px] font-display text-sm sm:text-lg font-bold capitalize shadow-[0_4px_0_rgba(10,20,40,0.35)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FEF08A]"
            >
              {word}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const avatar = drawer?.avatar || {
    color: drawer?.avatarColor || '#3B82F6',
    eyes: 0,
    mouth: 0,
  };

  return (
    <div className="flex flex-col items-center gap-2 sm:gap-3 text-center max-h-full overflow-y-auto ink-scroll px-3 py-2 animate-sk-pop">
      <div className="p-1.5 rounded-full bg-white/15 border-2 border-white/30">
        <CartoonAvatar
          avatar={avatar}
          size={56}
          className="sm:w-[68px] sm:h-[68px] drop-shadow-[0_3px_0_rgba(10,20,40,0.3)]"
        />
      </div>
      <div className="space-y-1">
        <h2 className="font-display text-xl sm:text-3xl font-bold text-white drop-shadow-[0_2px_0_rgba(12,24,46,0.55)]">
          {drawer?.name ?? 'Player'} is choosing a word!
        </h2>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-xs sm:text-sm font-mono-tabular font-bold text-white">
          <Clock className="w-3.5 h-3.5 text-[#FEF08A]" aria-hidden="true" />
          <span>{timer}s</span>
        </span>
      </div>
    </div>
  );
}
