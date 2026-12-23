import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Crown,
  Eye,
  Flag,
  Gavel,
  Pencil,
  Users,
  UserX,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ReportReason } from '../shared/constants';
import type { PlayerPublic, SpectatorPublic, VoteKickStatus } from '../shared/types';
import { CartoonAvatar } from './AvatarSelector';

interface PlayerListProps {
  players: PlayerPublic[];
  spectators?: SpectatorPublic[];
  currentPlayerId: string;
  isHost?: boolean;
  isSpectator?: boolean;
  mutedPlayerIds?: string[];
  voteKickCounts?: Record<string, VoteKickStatus>;
  onKickPlayer?: (playerId: string) => void;
  onVoteKick?: (playerId: string) => void;
  onReportPlayer?: (playerId: string, reason: ReportReason, details?: string) => void;
  onToggleMutePlayer?: (playerId: string) => void;
}

const REPORT_OPTIONS: Array<{ value: ReportReason; label: string }> = [
  { value: 'inappropriate_drawing', label: 'Drawing' },
  { value: 'offensive_chat', label: 'Chat' },
  { value: 'cheating', label: 'Cheating' },
  { value: 'spam', label: 'Spam' },
];

export function PlayerList({
  players,
  spectators = [],
  currentPlayerId,
  isHost = false,
  isSpectator = false,
  mutedPlayerIds = [],
  voteKickCounts = {},
  onKickPlayer,
  onVoteKick,
  onReportPlayer,
  onToggleMutePlayer,
}: PlayerListProps) {
  const [confirmKickId, setConfirmKickId] = useState<string | null>(null);
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState<ReportReason>('offensive_chat');
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    };
  }, []);

  const handleKickClick = (targetId: string) => {
    if (!onKickPlayer || !isHost || targetId === currentPlayerId) return;
    if (confirmKickId === targetId) {
      if (resetTimerRef.current) {
        window.clearTimeout(resetTimerRef.current);
        resetTimerRef.current = null;
      }
      setConfirmKickId(null);
      onKickPlayer(targetId);
      return;
    }
    setConfirmKickId(targetId);
    if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    resetTimerRef.current = window.setTimeout(() => {
      setConfirmKickId(null);
      resetTimerRef.current = null;
    }, 3000);
  };

  const handleSubmitReport = (targetId: string) => {
    onReportPlayer?.(targetId, reportReason);
    setReportingId(null);
  };

  const sorted = [...players].sort((a, b) => b.score - a.score);
  const topScore = sorted[0]?.score ?? 0;
  const connectedPlayers = players.filter((p) => p.connected).length;
  const connectedSpectators = spectators.filter((s) => s.connected);

  return (
    <aside
      aria-label="Player list"
      className="sk-game-card overflow-hidden flex flex-col max-h-[240px] lg:max-h-none"
    >
      <div className="px-3 py-1.5 bg-[#F3F6FB] border-b border-[#D5DFEE] flex items-center justify-between gap-2 shrink-0">
        <span className="font-display text-xs font-bold uppercase tracking-wider text-[#334155] inline-flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-[#2D86F7]" aria-hidden="true" />
          Players
        </span>
        <span className="font-mono-tabular text-[11px] font-bold text-[#526074] inline-flex items-center gap-2">
          <span>{players.length}</span>
          {connectedSpectators.length > 0 && (
            <span
              className="inline-flex items-center gap-0.5 text-[#1D4ED8]"
              title={`${connectedSpectators.length} watching`}
            >
              <Eye className="w-3 h-3" aria-hidden="true" />
              {connectedSpectators.length}
            </span>
          )}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto ink-scroll divide-y divide-[#E6EDF6]">
        {sorted.map((p, idx) => {
          const isSelf = p.id === currentPlayerId;
          const isLeader = idx === 0 && topScore > 0;
          const canKick = isHost && Boolean(onKickPlayer) && !isSelf && !isSpectator;
          const canVoteKick = !isHost && !isSpectator && !p.isHost && !isSelf && connectedPlayers >= 3 && Boolean(onVoteKick);
          const canMute = !isSpectator && !isSelf && Boolean(onToggleMutePlayer);
          const canReport = !isSpectator && !isSelf && Boolean(onReportPlayer);
          const isMuted = mutedPlayerIds.includes(p.id);
          const isConfirming = confirmKickId === p.id;
          const voteStatus = voteKickCounts[p.id];
          const avatar = p.avatar || { color: p.avatarColor, eyes: 0, mouth: 0 };

          const rowBg = p.hasGuessed
            ? 'bg-[#DCFCE7] border-l-4 border-l-[#3BC427]'
            : p.isDrawing
              ? 'bg-[#EFF6FF] border-l-4 border-l-[#2D86F7]'
              : idx % 2 === 1
                ? 'bg-[#F8FAFD] border-l-4 border-l-transparent'
                : 'bg-white border-l-4 border-l-transparent';

          return (
            <div key={p.id} className={`${rowBg} px-2 py-1.5 transition-colors`}>
              <div className="flex items-center gap-2 min-h-[50px]">
                <span
                  className={`font-mono-tabular text-[11px] font-bold w-6 h-6 rounded-[6px] flex items-center justify-center shrink-0 ${
                    isLeader
                      ? 'bg-[#FEF08A] text-[#854D0E] border border-[#EAB308]/60'
                      : 'text-[#475569] bg-[#F1F5F9]'
                  }`}
                  title={isLeader ? 'Current leader' : `Rank ${idx + 1}`}
                >
                  #{idx + 1}
                </span>

                <div className="flex-1 min-w-0 leading-tight">
                  <div className="flex items-center gap-1 min-w-0">
                    {p.isHost && (
                      <Crown
                        className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0"
                        aria-label="Host"
                      />
                    )}
                    <span
                      title={p.name}
                      className={`text-[13px] font-bold truncate ${
                        isSelf ? 'text-[#1D4ED8]' : 'text-[#1B2430]'
                      }`}
                    >
                      {p.name}
                      {isSelf ? ' (You)' : ''}
                    </span>
                  </div>

                  <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 mt-0.5">
                    <span className="text-[11px] font-mono-tabular font-bold text-[#475569]">
                      {p.score} pts
                    </span>
                    {p.isDrawing && (
                      <span className="text-[10px] font-extrabold text-[#1D4ED8] uppercase tracking-wide">
                        Drawing
                      </span>
                    )}
                    {!p.isDrawing && p.hasGuessed && (
                      <span className="text-[10px] font-extrabold text-[#166534] uppercase tracking-wide">
                        Guessed
                      </span>
                    )}
                    {voteStatus && (
                      <span
                        className="text-[10px] font-mono-tabular font-bold px-1 rounded bg-amber-100 text-amber-800 border border-amber-300"
                        title="Active vote-kick count"
                      >
                        {voteStatus.count}/{voteStatus.required}
                      </span>
                    )}
                  </div>

                  {/* Compact Moderation Actions */}
                  {(canKick || canVoteKick || canMute || canReport) && (
                    <div className="flex items-center gap-1 mt-1">
                      {canMute && (
                        <button
                          type="button"
                          onClick={() => onToggleMutePlayer?.(p.id)}
                          title={isMuted ? `Unmute ${p.name}` : `Mute ${p.name} chat`}
                          aria-label={isMuted ? `Unmute ${p.name}` : `Mute ${p.name}`}
                          className={`p-0.5 rounded-[4px] cursor-pointer transition-colors ${
                            isMuted
                              ? 'bg-slate-700 text-white'
                              : 'text-[#64748B] hover:text-[#1B2430] hover:bg-slate-200/70'
                          }`}
                        >
                          {isMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                        </button>
                      )}
                      {canReport && (
                        <button
                          type="button"
                          onClick={() => setReportingId(reportingId === p.id ? null : p.id)}
                          title={`Report ${p.name}`}
                          aria-label={`Report ${p.name}`}
                          className={`p-0.5 rounded-[4px] cursor-pointer transition-colors ${
                            reportingId === p.id
                              ? 'bg-amber-500 text-white'
                              : 'text-[#64748B] hover:text-amber-700 hover:bg-amber-100/80'
                          }`}
                        >
                          <Flag className="w-3 h-3" />
                        </button>
                      )}
                      {canVoteKick && (
                        <button
                          type="button"
                          onClick={() => onVoteKick?.(p.id)}
                          title={`Vote to kick ${p.name}`}
                          aria-label={`Vote to kick ${p.name}`}
                          className="p-0.5 rounded-[4px] text-[#64748B] hover:text-rose-700 hover:bg-rose-100/80 cursor-pointer transition-colors"
                        >
                          <Gavel className="w-3 h-3" />
                        </button>
                      )}
                      {canKick && (
                        <button
                          type="button"
                          onClick={() => handleKickClick(p.id)}
                          title={isConfirming ? `Click again to remove ${p.name}` : `Remove ${p.name}`}
                          aria-label={isConfirming ? `Confirm remove ${p.name}` : `Remove ${p.name}`}
                          className={`inline-flex items-center gap-0.5 px-1 py-0.5 rounded-[4px] text-[10px] font-bold cursor-pointer transition-colors ${
                            isConfirming
                              ? 'bg-rose-600 text-white'
                              : 'text-[#64748B] hover:text-rose-700 hover:bg-rose-100/80'
                          }`}
                        >
                          <UserX className="w-3 h-3 shrink-0" aria-hidden="true" />
                          {isConfirming && <span>Kick?</span>}
                        </button>
                      )}
                    </div>
                  )}

                  {!p.connected && (
                    <div className="text-[10px] font-bold text-amber-700 leading-tight">
                      reconnecting...
                    </div>
                  )}
                </div>

                <div className="relative shrink-0 flex items-center">
                  {p.isDrawing && (
                    <span
                      className="sk-pencil-scribble w-5 h-5 rounded-full bg-[#FEF08A] border border-[#1B2430] flex items-center justify-center -mr-2 z-10 shrink-0 shadow-sm"
                      aria-label="Drawing now"
                      title="Drawing now"
                    >
                      <Pencil className="w-2.5 h-2.5 text-[#1B2430]" aria-hidden="true" />
                    </span>
                  )}
                  {!p.isDrawing && p.hasGuessed && (
                    <span
                      className="w-5 h-5 rounded-full bg-[#3BC427] border border-[#1B2430] text-white flex items-center justify-center -mr-2 z-10 shrink-0 shadow-sm"
                      aria-label="Guessed correctly"
                      title="Guessed correctly"
                    >
                      <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />
                    </span>
                  )}
                  <CartoonAvatar avatar={avatar} size={36} muted={!p.connected} />
                </div>
              </div>

              {/* Inline quick report chooser */}
              {reportingId === p.id && canReport && (
                <div className="mt-1.5 pt-1.5 border-t border-[#DCE5F1] flex items-center gap-1">
                  <select
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value as ReportReason)}
                    aria-label="Report reason"
                    className="flex-1 min-w-0 h-6 px-1 text-[10px] font-semibold bg-white border border-[#C2CFE0] rounded-[4px] text-[#1B2430]"
                  >
                    {REPORT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleSubmitReport(p.id)}
                    className="h-6 px-2 rounded-[4px] bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-bold cursor-pointer shrink-0"
                  >
                    Send
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Connected Spectators Strip */}
      {connectedSpectators.length > 0 && (
        <div className="px-2.5 py-1.5 bg-[#EFF6FF] border-t border-[#D5DFEE] shrink-0">
          <div className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#1E40AF] mb-1">
            <Eye className="w-3 h-3" aria-hidden="true" />
            <span>Spectators ({connectedSpectators.length})</span>
          </div>
          <div className="flex flex-wrap gap-1">
            {connectedSpectators.map((s) => (
              <span
                key={s.id}
                className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white border border-[#BFDBFE] text-[#334155] truncate max-w-[110px]"
              >
                {s.name}
                {s.id === currentPlayerId ? ' (You)' : ''}
              </span>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}
