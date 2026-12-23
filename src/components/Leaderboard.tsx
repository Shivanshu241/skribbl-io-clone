import { Film, Home, RotateCcw, Trophy } from 'lucide-react';
import type { PlayerPublic } from '../shared/types';
import { CartoonAvatar } from './AvatarSelector';

interface LeaderboardProps {
  winners: PlayerPublic[];
  isHost: boolean;
  hasReplay?: boolean;
  onOpenReplay?: () => void;
  onPlayAgain: () => void;
  onReturnHome: () => void;
}

function CelebrationStars() {
  return (
    <svg
      viewBox="0 0 220 26"
      className="w-[180px] sm:w-[220px] h-auto mx-auto -mb-1"
      aria-hidden="true"
    >
      <circle cx="24" cy="14" r="3.5" fill="#22C55E" />
      <rect x="44" y="6" width="6" height="6" rx="1.5" fill="#EF4444" transform="rotate(24 47 9)" />
      <path d="M74 6l2.2 4.6 5 .6-3.6 3.4.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.4 5-.6z" fill="#FACC15" stroke="#1B2430" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M146 6l2.2 4.6 5 .6-3.6 3.4.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.4 5-.6z" fill="#FACC15" stroke="#1B2430" strokeWidth="1.2" strokeLinejoin="round" />
      <rect x="170" y="7" width="7" height="5" rx="1.5" fill="#3B82F6" transform="rotate(-18 173.5 9.5)" />
      <circle cx="196" cy="14" r="3.5" fill="#EC4899" />
    </svg>
  );
}

export function Leaderboard({
  winners,
  isHost,
  hasReplay = false,
  onOpenReplay,
  onPlayAgain,
  onReturnHome,
}: LeaderboardProps) {
  const first = winners[0];
  const second = winners[1];
  const third = winners[2];

  return (
    <div className="max-w-lg w-full px-2 sm:px-4 py-2 sm:py-3 space-y-2 sm:space-y-3 max-h-full overflow-y-auto ink-scroll animate-sk-pop text-center">
      <div className="space-y-0.5">
        <CelebrationStars />
        <div className="inline-flex items-center gap-1.5 sm:gap-2">
          <Trophy className="w-5 h-5 sm:w-7 sm:h-7 text-[#FACC15] fill-[#FACC15] drop-shadow-[0_2px_0_rgba(12,24,46,0.45)]" aria-hidden="true" />
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white drop-shadow-[0_2px_0_rgba(12,24,46,0.5)]">
            Game Over!
          </h2>
        </div>
        {first && (
          <p className="text-xs sm:text-sm font-bold text-white/95">
            Champion:{' '}
            <span className="text-[#FEF08A] font-extrabold">{first.name}</span>{' '}
            <span className="font-mono-tabular text-[#86EFAC]">({first.score} pts)</span>
          </p>
        )}
      </div>

      {/* Playful Gold / Silver / Bronze Podium */}
      {winners.length >= 2 && (
        <div className="flex items-end justify-center gap-2 sm:gap-3 pt-1">
          {second && (
            <div className="flex flex-col items-center gap-0.5 sm:gap-1 w-20 sm:w-24">
              <CartoonAvatar
                avatar={second.avatar || { color: second.avatarColor, eyes: 0, mouth: 0 }}
                size={34}
                className="sm:w-[44px] sm:h-[44px] drop-shadow-[0_2px_0_rgba(10,20,40,0.3)]"
              />
              <span className="text-[11px] sm:text-xs font-bold text-white truncate max-w-full">
                {second.name}
              </span>
              <span className="text-[10px] sm:text-[11px] font-mono-tabular font-bold text-slate-200">
                {second.score}
              </span>
              <div className="w-full h-10 sm:h-14 bg-gradient-to-b from-[#E2E8F0] to-[#CBD5E1] border-2 border-[#1B2430] rounded-t-[8px] flex items-center justify-center font-display text-base sm:text-xl font-bold text-[#1B2430] shadow-[inset_0_2px_0_rgba(255,255,255,0.7)]">
                2nd
              </div>
            </div>
          )}

          {first && (
            <div className="flex flex-col items-center gap-0.5 sm:gap-1 w-24 sm:w-28">
              <CartoonAvatar
                avatar={first.avatar || { color: first.avatarColor, eyes: 0, mouth: 0 }}
                size={44}
                className="sm:w-[54px] sm:h-[54px] drop-shadow-[0_3px_0_rgba(10,20,40,0.35)]"
              />
              <span className="text-xs sm:text-sm font-extrabold text-[#FEF08A] truncate max-w-full">
                {first.name}
              </span>
              <span className="text-[11px] sm:text-xs font-mono-tabular font-bold text-[#86EFAC]">
                {first.score}
              </span>
              <div className="w-full h-14 sm:h-20 bg-gradient-to-b from-[#FDE047] to-[#F59E0B] border-2 border-[#1B2430] rounded-t-[8px] flex items-center justify-center font-display text-lg sm:text-2xl font-bold text-[#1B2430] shadow-[inset_0_2px_0_rgba(255,255,255,0.6)]">
                1st
              </div>
            </div>
          )}

          {third && (
            <div className="flex flex-col items-center gap-0.5 sm:gap-1 w-20 sm:w-24">
              <CartoonAvatar
                avatar={third.avatar || { color: third.avatarColor, eyes: 0, mouth: 0 }}
                size={32}
                className="sm:w-[40px] sm:h-[40px] drop-shadow-[0_2px_0_rgba(10,20,40,0.3)]"
              />
              <span className="text-[11px] sm:text-xs font-bold text-white truncate max-w-full">
                {third.name}
              </span>
              <span className="text-[10px] sm:text-[11px] font-mono-tabular font-bold text-orange-200">
                {third.score}
              </span>
              <div className="w-full h-8 sm:h-10 bg-gradient-to-b from-[#F59E0B] to-[#C2410C] border-2 border-[#1B2430] rounded-t-[8px] flex items-center justify-center font-display text-sm sm:text-lg font-bold text-white shadow-[inset_0_2px_0_rgba(255,255,255,0.35)]">
                3rd
              </div>
            </div>
          )}
        </div>
      )}

      {/* Full Rankings Table */}
      <div className="bg-white border-2 border-[#20406d] rounded-[9px] overflow-hidden divide-y divide-[#E6EDF6] text-left shadow-[0_4px_0_rgba(10,20,40,0.32)]">
        {winners.map((p, idx) => (
          <div
            key={p.id}
            className={`px-3 py-1.5 sm:px-3.5 sm:py-2 flex items-center justify-between gap-2 ${
              idx === 0 ? 'bg-[#FEF9C3]' : idx % 2 === 1 ? 'bg-[#F8FAFD]' : 'bg-white'
            }`}
          >
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <span
                className={`font-mono-tabular text-[11px] font-bold w-6 h-5 rounded-[5px] flex items-center justify-center shrink-0 ${
                  idx === 0
                    ? 'bg-[#FACC15] text-[#1B2430]'
                    : idx === 1
                      ? 'bg-[#CBD5E1] text-[#1B2430]'
                      : idx === 2
                        ? 'bg-[#FDBA74] text-[#7C2D12]'
                        : 'text-[#475569]'
                }`}
              >
                #{idx + 1}
              </span>
              <CartoonAvatar
                avatar={p.avatar || { color: p.avatarColor, eyes: 0, mouth: 0 }}
                size={26}
              />
              <span className="text-xs sm:text-sm font-bold text-[#1B2430] truncate">{p.name}</span>
            </div>
            <span className="font-mono-tabular text-xs sm:text-sm font-extrabold text-[#1B2430] shrink-0">
              {p.score} pts
            </span>
          </div>
        ))}
      </div>

      {/* Replay & Home Actions */}
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 pb-1">
        {isHost ? (
          <button
            type="button"
            onClick={onPlayAgain}
            className="h-9 sm:h-10 px-4 sm:px-5 rounded-[7px] sk-btn-green font-display text-sm sm:text-base font-bold inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#72F758]"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Play Again</span>
          </button>
        ) : (
          <span className="text-xs font-bold text-white/95 bg-white/15 border border-white/25 rounded-full px-3 py-1">
            Waiting for host to start a new game...
          </span>
        )}
        {hasReplay && onOpenReplay && (
          <button
            type="button"
            onClick={onOpenReplay}
            className="h-9 sm:h-10 px-4 rounded-[7px] bg-[#FEF08A] hover:bg-[#FDE047] border-2 border-[#1B2430] font-display text-sm sm:text-base font-bold text-[#1B2430] inline-flex items-center gap-1.5 cursor-pointer shadow-[0_3px_0_rgba(12,24,46,0.3)]"
          >
            <Film className="w-4 h-4" aria-hidden="true" />
            <span>Last Replay</span>
          </button>
        )}
        <button
          type="button"
          onClick={onReturnHome}
          className="h-9 sm:h-10 px-4 sm:px-5 rounded-[7px] sk-btn-blue font-display text-sm sm:text-base font-bold inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <Home className="w-4 h-4" aria-hidden="true" />
          <span>Return to Home</span>
        </button>
      </div>
    </div>
  );
}
