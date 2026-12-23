import { useState } from 'react';
import { Check, Clock, Copy, Eye, LogOut, Volume2, VolumeX } from 'lucide-react';
import type { ReportReason } from '../shared/constants';
import type { FillAction, NormalizedPoint, RoomStateView } from '../shared/types';
import { copyTextToClipboard } from '../lib/clipboard';
import { PlayerList } from './PlayerList';
import { ChatPanel } from './ChatPanel';
import { DrawingCanvas, type DrawingCanvasHandle } from './DrawingCanvas';
import { WordSelection } from './WordSelection';
import { RoundSummary } from './RoundSummary';
import { Leaderboard } from './Leaderboard';

interface GameLayoutProps {
  room: RoomStateView;
  currentPlayerId: string;
  secretWord: string | null;
  wordChoices: string[];
  muted: boolean;
  isSpectator?: boolean;
  mutedPlayerIds?: string[];
  canvasRef: React.RefObject<DrawingCanvasHandle | null>;
  onToggleMute: () => void;
  onLeave: () => void;
  onSelectWord: (word: string) => void;
  onPlayAgain: () => void;
  onOpenReplay?: () => void;
  onKickPlayer?: (playerId: string) => void;
  onVoteKick?: (playerId: string) => void;
  onReportPlayer?: (playerId: string, reason: ReportReason, details?: string) => void;
  onToggleMutePlayer?: (playerId: string) => void;
  onStrokeStart: (stroke: {
    id: string;
    tool: 'brush' | 'eraser';
    color: string;
    size: number;
    point: NormalizedPoint;
  }) => void;
  onStrokePoints: (id: string, points: NormalizedPoint[]) => void;
  onStrokeEnd: (id: string) => void;
  onFill: (action: FillAction) => void;
  onUndo: () => void;
  onClear: () => void;
  onSendChat: (text: string) => void;
  onNotify?: (message: string) => void;
}

const MINI_LOGO_LETTERS = [
  { ch: 's', color: '#EF4444', rot: -6, y: -1 },
  { ch: 'k', color: '#F97316', rot: 4, y: 1.5 },
  { ch: 'r', color: '#FACC15', rot: -4, y: -1.5 },
  { ch: 'i', color: '#22C55E', rot: 4, y: 1 },
  { ch: 'b', color: '#06B6D4', rot: -5, y: -1 },
  { ch: 'b', color: '#3B82F6', rot: 5, y: 1.5 },
  { ch: 'l', color: '#8B5CF6', rot: -4, y: -1.5 },
  { ch: '.', color: '#FFFFFF', rot: 0, y: 2 },
  { ch: 'i', color: '#EC4899', rot: 4, y: -1 },
  { ch: 'o', color: '#F59E0B', rot: -5, y: 1 },
];

function MiniPencilIcon() {
  return (
    <svg
      viewBox="0 0 40 40"
      className="w-6 h-6 sm:w-7 sm:h-7 shrink-0 overflow-visible drop-shadow-[0_2px_0_rgba(18,38,70,0.28)]"
      aria-hidden="true"
    >
      <g transform="rotate(42 20 20)">
        <rect x="14.5" y="2" width="11" height="6.5" rx="2.5" fill="#F472B6" stroke="#1B2430" strokeWidth="2.1" />
        <rect x="14.5" y="7" width="11" height="4.5" fill="#CBD5E1" stroke="#1B2430" strokeWidth="2.1" />
        <rect x="14.5" y="11.5" width="11" height="17" fill="#FACC15" stroke="#1B2430" strokeWidth="2.1" />
        <path d="M14.5 28.5 L20 37 L25.5 28.5 Z" fill="#FDE68A" stroke="#1B2430" strokeWidth="2.1" strokeLinejoin="round" />
        <path d="M18.2 34 L20 37 L21.8 34 Z" fill="#1B2430" />
      </g>
    </svg>
  );
}

export function GameLayout({
  room,
  currentPlayerId,
  secretWord,
  wordChoices,
  muted,
  isSpectator = false,
  mutedPlayerIds = [],
  canvasRef,
  onToggleMute,
  onLeave,
  onSelectWord,
  onPlayAgain,
  onOpenReplay,
  onKickPlayer,
  onVoteKick,
  onReportPlayer,
  onToggleMutePlayer,
  onStrokeStart,
  onStrokePoints,
  onStrokeEnd,
  onFill,
  onUndo,
  onClear,
  onSendChat,
  onNotify,
}: GameLayoutProps) {
  const [copiedCode, setCopiedCode] = useState(false);

  const me = isSpectator ? undefined : room.players.find((p) => p.id === currentPlayerId);
  const drawer = room.players.find((p) => p.id === room.currentDrawerId);
  const isHost = !isSpectator && currentPlayerId === room.hostId;
  const isDrawer = !isSpectator && currentPlayerId === room.currentDrawerId;
  const canDraw = room.phase === 'DRAWING' && isDrawer && !isSpectator;
  const isUrgent = room.phase === 'DRAWING' && room.timer <= 10;
  const gameMode = room.settings.gameMode || 'Normal';
  const wordCategory = room.settings.wordCategory || 'All';

  const progressPct =
    room.phase === 'GAME_OVER'
      ? 0
      : Math.max(0, Math.min(100, (room.timer / Math.max(1, room.phaseDuration)) * 100));

  const progressColor =
    room.phase === 'DRAWING'
      ? room.timer <= 10
        ? '#EF4444'
        : progressPct <= 35
          ? '#F59E0B'
          : '#3BC427'
      : room.phase === 'WORD_SELECTION'
        ? '#F59E0B'
        : '#2D86F7';

  const copyCode = async () => {
    const ok = await copyTextToClipboard(room.code);
    if (ok) {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1500);
    } else {
      onNotify?.(`Room code: ${room.code}`);
    }
  };

  const renderCenterHeader = () => {
    if (room.phase === 'WORD_SELECTION') {
      return (
        <div className="flex flex-col items-center leading-tight min-w-0">
          <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider">
            {isDrawer ? 'Your turn' : 'Next turn'}
          </span>
          <span className="font-display text-base sm:text-xl font-bold text-[#1B2430] tracking-tight truncate max-w-full">
            {isDrawer ? 'Choose a word!' : `${drawer?.name ?? 'Player'} is picking...`}
          </span>
        </div>
      );
    }

    if (room.phase === 'DRAWING') {
      if (isDrawer && secretWord) {
        return (
          <div className="flex flex-col items-center leading-tight min-w-0 max-w-full">
            <span className="text-[10px] font-extrabold text-[#2D86F7] uppercase tracking-wider">
              Draw this word
            </span>
            <span className="font-display text-lg sm:text-2xl font-bold text-[#1B2430] uppercase tracking-wide truncate max-w-full px-2.5 py-0.5 rounded-[6px] bg-[#FEF9C3] border border-[#F59E0B]/50">
              {secretWord}
            </span>
          </div>
        );
      }

      if (me?.hasGuessed && secretWord) {
        return (
          <div className="flex flex-col items-center leading-tight min-w-0 max-w-full">
            <span className="text-[10px] font-extrabold text-[#237A16] uppercase tracking-wider">
              You guessed it!
            </span>
            <span className="font-display text-lg sm:text-2xl font-bold text-[#166534] uppercase tracking-wide truncate max-w-full px-2.5 py-0.5 rounded-[6px] bg-[#DCFCE7] border border-[#3BC427]/50">
              {secretWord}
            </span>
          </div>
        );
      }

      if (gameMode === 'Hidden') {
        return (
          <div className="flex flex-col items-center leading-tight min-w-0 max-w-full">
            <span className="text-[10px] font-extrabold text-[#6D28D9] uppercase tracking-wider">
              {isSpectator ? 'Hidden mode · Watching' : 'Hidden mode'}
            </span>
            <span className="font-display text-base sm:text-xl font-bold text-[#4C1D95] px-2.5 py-0.5 rounded-[6px] bg-[#F3E8FF] border border-[#DDD6FE]">
              No letter hints!
            </span>
          </div>
        );
      }

      return (
        <div className="flex flex-col items-center leading-tight min-w-0 max-w-full">
          <span className="text-[10px] font-extrabold text-[#526074] uppercase tracking-wider">
            {isSpectator ? 'Watching guess' : 'Guess this'}
          </span>
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 min-w-0 max-w-full">
            <span
              className="font-mono-tabular text-base sm:text-[1.45rem] font-bold tracking-[0.14em] sm:tracking-[0.22em] text-[#1B2430] text-center break-words"
              aria-label="Word hint blanks"
            >
              {room.wordHint || '_ _ _'}
            </span>
            {room.wordLengthGroups.length > 0 && (
              <span
                className="text-[11px] sm:text-xs font-mono-tabular font-bold text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] rounded-[4px] px-1.5 py-0.5 shrink-0"
                title="Letters per word"
              >
                {room.wordLengthGroups.join(' · ')}
              </span>
            )}
          </div>
        </div>
      );
    }

    if (room.phase === 'ROUND_END' && room.lastTurnSummary) {
      return (
        <div className="flex flex-col items-center leading-tight min-w-0 max-w-full">
          <span className="text-[10px] font-extrabold text-[#64748B] uppercase tracking-wider">
            The word was
          </span>
          <span className="font-display text-lg sm:text-2xl font-bold text-[#166534] uppercase tracking-wide truncate max-w-full px-2.5 rounded-[6px] bg-[#DCFCE7] border border-[#3BC427]/40">
            {room.lastTurnSummary.word}
          </span>
        </div>
      );
    }

    return (
      <span className="font-display text-xl sm:text-2xl font-bold text-[#1B2430] tracking-tight">
        Game Over!
      </span>
    );
  };

  const renderOverlay = () => {
    if (room.phase === 'WORD_SELECTION') {
      return (
        <WordSelection
          isDrawer={isDrawer}
          drawer={drawer}
          choices={isDrawer ? wordChoices : []}
          timer={room.timer}
          onSelectWord={onSelectWord}
        />
      );
    }
    if (room.phase === 'ROUND_END' && room.lastTurnSummary) {
      return (
        <RoundSummary
          summary={room.lastTurnSummary}
          timer={room.timer}
          hasReplay={Boolean(room.hasReplay)}
          onOpenReplay={onOpenReplay}
        />
      );
    }
    if (room.phase === 'GAME_OVER') {
      return (
        <Leaderboard
          winners={room.winners}
          isHost={isHost}
          hasReplay={Boolean(room.hasReplay)}
          onOpenReplay={onOpenReplay}
          onPlayAgain={onPlayAgain}
          onReturnHome={onLeave}
        />
      );
    }
    return null;
  };

  return (
    <div className="min-h-screen lg:h-screen skribbl-bg flex flex-col p-2 sm:p-3 gap-2 lg:overflow-hidden">
      <div className="w-full max-w-[1440px] mx-auto flex flex-col flex-1 min-h-0 gap-2">
        {/* Playful compact top branding & room action strip */}
        <div className="flex items-center justify-between gap-2 px-0.5 shrink-0">
          <div className="flex items-center gap-1 min-w-0 select-none">
            <span
              aria-label="skribbl.io"
              className="font-display font-bold text-[1.45rem] sm:text-[1.7rem] leading-none flex items-center whitespace-nowrap shrink-0"
            >
              {MINI_LOGO_LETTERS.map((letter, idx) => (
                <span
                  key={`${letter.ch}-${idx}`}
                  aria-hidden="true"
                  className="inline-block"
                  style={{
                    color: letter.color,
                    WebkitTextStroke: '2.2px #1B2430',
                    paintOrder: 'stroke fill',
                    textShadow: '1px 2.5px 0 rgba(18,38,70,0.32)',
                    transform: `translateY(${letter.y}px) rotate(${letter.rot}deg)`,
                  }}
                >
                  {letter.ch}
                </span>
              ))}
            </span>
            <MiniPencilIcon />
            {gameMode !== 'Normal' && (
              <span
                className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-[5px] border-2 text-[10px] font-extrabold uppercase tracking-wide ml-1 ${
                  gameMode === 'Hidden'
                    ? 'bg-[#F3E8FF] border-[#5B21B6] text-[#5B21B6]'
                    : 'bg-[#E0F2FE] border-[#0369A1] text-[#0369A1]'
                }`}
              >
                {gameMode}
              </span>
            )}
            {wordCategory !== 'All' && (
              <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded-[5px] bg-white border-2 border-[#20406d] text-[10px] font-bold text-[#1D4ED8] ml-0.5">
                {wordCategory}
              </span>
            )}
            {isSpectator && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] bg-white border-2 border-[#20406d] text-[10px] font-extrabold text-[#1D4ED8] ml-1">
                <Eye className="w-3 h-3" aria-hidden="true" />
                <span>Spectating</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={copyCode}
              title="Click to copy room code"
              aria-label={`Copy room code ${room.code}`}
              className="sk-tool-btn h-8 px-2.5 rounded-[7px] bg-white border-2 border-[#20406d] text-xs font-mono-tabular font-bold text-[#1B2430] inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#EFF6FF] shadow-[0_2px_0_rgba(18,40,74,0.2)] whitespace-nowrap"
            >
              <span className="hidden min-[430px]:inline text-[10px] font-sans font-extrabold uppercase tracking-wide text-[#526074]">
                Room
              </span>
              <span className="text-[#1D4ED8]">{room.code}</span>
              {copiedCode ? (
                <Check className="w-3.5 h-3.5 text-[#289619] shrink-0" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#526074] shrink-0" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={onLeave}
              aria-label="Leave room"
              title="Leave room"
              className="sk-tool-btn h-8 px-2.5 rounded-[7px] bg-white border-2 border-[#20406d] text-xs font-bold text-[#1B2430] inline-flex items-center gap-1 cursor-pointer hover:bg-rose-50 hover:text-rose-700 hover:border-rose-700 shadow-[0_2px_0_rgba(18,40,74,0.2)] whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Leave</span>
            </button>
          </div>
        </div>

        {/* Polished white Game Status Header (Timer + Round | Word / Status | Audio) + subtle countdown bar */}
        <header className="sk-game-card relative overflow-hidden min-h-[60px] shrink-0">
          <div className="py-2 sm:py-0 sm:min-h-[60px] px-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-3 gap-y-1.5">
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <div
                className={`h-10 min-w-[56px] sm:min-w-[62px] px-2.5 rounded-[8px] border-2 flex items-center justify-center gap-1.5 font-mono-tabular font-bold text-sm sm:text-base transition-colors ${
                  isUrgent
                    ? 'sk-timer-urgent bg-rose-50 border-rose-600 text-rose-700'
                    : 'bg-[#F3F6FB] border-[#20406d] text-[#1B2430] shadow-[inset_0_2px_0_rgba(255,255,255,0.7)]'
                }`}
                aria-label={`${room.phase === 'GAME_OVER' ? 0 : room.timer} seconds remaining`}
              >
                <Clock
                  className={`w-4 h-4 shrink-0 ${isUrgent ? 'text-rose-600' : 'text-[#2D86F7]'}`}
                  aria-hidden="true"
                />
                <span>{room.phase === 'GAME_OVER' ? 0 : room.timer}</span>
              </div>

              <div className="flex flex-col leading-tight">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#64748B] hidden sm:block">
                  Round
                </span>
                <span className="font-display text-sm sm:text-base font-bold text-[#1B2430] whitespace-nowrap">
                  <span className="sm:hidden">R</span>
                  <span className="hidden sm:inline">Round </span>
                  {Math.max(1, room.currentRound)}{' '}
                  <span className="text-[#64748B] font-semibold">of</span> {room.totalRounds}
                </span>
              </div>
            </div>

            <div className="order-3 w-full pt-1.5 border-t border-[#E6EDF6] sm:order-none sm:w-auto sm:flex-1 sm:pt-0 sm:border-t-0 flex items-center justify-center min-w-0 sm:px-2">
              {renderCenterHeader()}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                title={muted ? 'Unmute sound effects' : 'Mute sound effects'}
                className={`sk-tool-btn w-9 h-9 rounded-[8px] border-2 flex items-center justify-center cursor-pointer ${
                  muted
                    ? 'bg-slate-100 border-[#94A3B8] text-[#64748B]'
                    : 'bg-[#EFF6FF] border-[#20406d] text-[#1D4ED8] hover:bg-[#DBEAFE]'
                }`}
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Subtle server-authoritative visual countdown bar */}
          <div
            className="h-[4px] w-full bg-[#E6EDF6] overflow-hidden"
            role="presentation"
            aria-hidden="true"
          >
            <div
              className="h-full transition-[width,background-color] duration-700 ease-linear motion-reduce:transition-none"
              style={{
                width: `${progressPct}%`,
                backgroundColor: progressColor,
              }}
            />
          </div>
        </header>

        {/* Main Classic 3-Column Arena: Left Players | Center Canvas (+Toolbar) | Right Chat */}
        <main className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[232px_minmax(0,1fr)_288px] gap-2.5 items-stretch">
          <div className="order-2 lg:order-1 min-h-0 flex flex-col">
            <PlayerList
              players={room.players}
              spectators={room.spectators}
              currentPlayerId={currentPlayerId}
              isHost={isHost}
              isSpectator={isSpectator}
              mutedPlayerIds={mutedPlayerIds}
              voteKickCounts={room.voteKickCounts}
              onKickPlayer={onKickPlayer}
              onVoteKick={onVoteKick}
              onReportPlayer={onReportPlayer}
              onToggleMutePlayer={onToggleMutePlayer}
            />
          </div>

          <div className="order-1 lg:order-2 lg:min-h-0 flex flex-col">
            <DrawingCanvas
              ref={canvasRef}
              canDraw={canDraw}
              onStrokeStart={onStrokeStart}
              onStrokePoints={onStrokePoints}
              onStrokeEnd={onStrokeEnd}
              onFill={onFill}
              onUndo={onUndo}
              onClear={onClear}
              overlay={renderOverlay()}
            />
          </div>

          <div className="order-3 min-h-[230px] max-h-[320px] lg:max-h-none lg:min-h-0 flex flex-col">
            <ChatPanel
              messages={room.messages}
              onSend={onSendChat}
              phase={room.phase}
              isDrawer={isDrawer}
              hasGuessed={Boolean(me?.hasGuessed)}
              isSpectator={isSpectator}
              currentPlayerId={currentPlayerId}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
