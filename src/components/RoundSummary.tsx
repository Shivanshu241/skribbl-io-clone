import { Clock, Film, Pencil } from 'lucide-react';
import type { TurnSummary } from '../shared/types';
import { CartoonAvatar } from './AvatarSelector';

interface RoundSummaryProps {
  summary: TurnSummary;
  timer: number;
  hasReplay?: boolean;
  onOpenReplay?: () => void;
}

export function RoundSummary({ summary, timer, hasReplay = false, onOpenReplay }: RoundSummaryProps) {
  const reasonLabel =
    summary.reason === 'all_guessed'
      ? 'Everyone guessed the word!'
      : summary.reason === 'drawer_left'
        ? 'The drawer left the game'
        : "Time's up!";

  const reasonTone =
    summary.reason === 'all_guessed'
      ? 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]'
      : summary.reason === 'drawer_left'
        ? 'bg-amber-100 text-amber-900 border-amber-300'
        : 'bg-[#EFF6FF] text-[#1E40AF] border-[#93C5FD]';

  return (
    <div className="text-center max-w-md w-full max-h-full overflow-y-auto ink-scroll px-2 sm:px-4 py-2 space-y-2 sm:space-y-3 animate-sk-pop">
      <div className="space-y-1">
        <span
          className={`inline-block px-2.5 py-0.5 rounded-full border text-[11px] sm:text-xs font-extrabold uppercase tracking-wider ${reasonTone}`}
        >
          {reasonLabel}
        </span>
        <h2 className="font-display text-xl sm:text-3xl font-bold text-white drop-shadow-[0_2px_0_rgba(12,24,46,0.5)] break-words">
          The word was{' '}
          <span className="inline-block px-2 py-0.5 rounded-[7px] bg-[#FEF08A] text-[#1B2430] border-2 border-[#1B2430] uppercase tracking-wide shadow-[0_2px_0_rgba(12,24,46,0.3)]">
            {summary.word}
          </span>
        </h2>
      </div>

      <div className="bg-white border-2 border-[#20406d] rounded-[9px] divide-y divide-[#E6EDF6] max-h-[140px] sm:max-h-[220px] overflow-y-auto ink-scroll text-left shadow-[0_4px_0_rgba(10,20,40,0.32)]">
        {summary.standings.map((p, idx) => {
          const avatar = p.avatar || { color: p.avatarColor, eyes: 0, mouth: 0 };
          return (
            <div
              key={p.id}
              className={`px-3 py-1.5 sm:px-3.5 sm:py-2 flex items-center justify-between gap-2 sm:gap-3 ${
                idx % 2 === 1 ? 'bg-[#F8FAFD]' : 'bg-white'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono-tabular text-[11px] font-bold text-[#64748B] w-5 shrink-0">
                  #{idx + 1}
                </span>
                <CartoonAvatar avatar={avatar} size={26} />
                <span className="text-xs sm:text-sm font-bold text-[#1B2430] truncate">
                  {p.name}
                </span>
                {p.isDrawing && (
                  <span
                    className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] rounded-[4px] px-1 py-0.5 shrink-0"
                    title="Drawer"
                  >
                    <Pencil className="w-2.5 h-2.5" aria-hidden="true" />
                    <span className="hidden min-[420px]:inline">drawer</span>
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 sm:gap-3 shrink-0 font-mono-tabular">
                <span
                  className={`text-xs sm:text-sm font-extrabold px-1.5 py-0.5 rounded-[5px] ${
                    p.roundScore > 0
                      ? 'bg-[#DCFCE7] text-[#166534]'
                      : 'bg-rose-50 text-rose-600'
                  }`}
                >
                  +{p.roundScore}
                </span>
                <span className="text-[11px] sm:text-xs font-bold text-[#475569] w-11 sm:w-14 text-right">
                  {p.totalScore}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-[11px] sm:text-xs font-mono-tabular font-bold text-white">
          <Clock className="w-3.5 h-3.5 text-[#FEF08A]" aria-hidden="true" />
          <span>Next turn in {timer}s...</span>
        </span>
        {hasReplay && onOpenReplay && (
          <button
            type="button"
            onClick={onOpenReplay}
            className="h-7 px-3 rounded-full bg-[#FEF08A] hover:bg-[#FDE047] border-2 border-[#1B2430] text-[11px] sm:text-xs font-bold text-[#1B2430] inline-flex items-center gap-1.5 cursor-pointer shadow-[0_2px_0_rgba(12,24,46,0.3)]"
          >
            <Film className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Watch Replay</span>
          </button>
        )}
      </div>
    </div>
  );
}
