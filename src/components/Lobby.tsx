import { useState } from 'react';
import { Check, Copy, Crown, Eye, Link2, LogOut, UserX } from 'lucide-react';
import type { RoomSettings as RoomSettingsType, RoomStateView } from '../shared/types';
import { copyTextToClipboard } from '../lib/clipboard';
import { CartoonAvatar } from './AvatarSelector';
import { RoomSettings } from './RoomSettings';
import { ChatPanel } from './ChatPanel';

interface LobbyProps {
  room: RoomStateView;
  currentPlayerId: string;
  isSpectator?: boolean;
  onLeave: () => void;
  onToggleReady: () => void;
  onUpdateSettings: (settings: Partial<RoomSettingsType>) => void;
  onStartGame: () => void;
  onKickPlayer: (playerId: string) => void;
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
      className="w-7 h-7 sm:w-8 sm:h-8 shrink-0 overflow-visible drop-shadow-[0_2px_0_rgba(18,38,70,0.28)]"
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

export function Lobby({
  room,
  currentPlayerId,
  isSpectator = false,
  onLeave,
  onToggleReady,
  onUpdateSettings,
  onStartGame,
  onKickPlayer,
  onSendChat,
  onNotify,
}: LobbyProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const me = room.players.find((p) => p.id === currentPlayerId);
  const isHost = !isSpectator && currentPlayerId === room.hostId;
  const connectedPlayers = room.players.filter((p) => p.connected);
  const connectedCount = connectedPlayers.length;
  const readyCount = connectedPlayers.filter((p) => p.isHost || p.isReady).length;
  const connectedSpectators = (room.spectators || []).filter((s) => s.connected);

  const copyCode = async () => {
    const ok = await copyTextToClipboard(room.code);
    if (ok) {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1600);
    } else {
      onNotify?.(`Room code: ${room.code}`);
    }
  };

  const copyInviteLink = async () => {
    const url = `${window.location.origin}/?room=${room.code}`;
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } else {
      onNotify?.('Could not copy automatically — select the link box to copy.');
    }
  };

  return (
    <div className="min-h-screen skribbl-bg py-4 px-3 sm:px-5 flex flex-col items-center">
      <div className="w-full max-w-[1060px] flex flex-col gap-3">
        {/* Compact classic header row */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex items-center gap-1 select-none">
              <span
                aria-label="skribbl.io"
                className="font-display font-bold text-3xl sm:text-4xl leading-none flex items-center"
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
                      textShadow: '1px 3px 0 rgba(18,38,70,0.32)',
                      transform: `translateY(${letter.y}px) rotate(${letter.rot}deg)`,
                    }}
                  >
                    {letter.ch}
                  </span>
                ))}
              </span>
              <MiniPencilIcon />
            </div>
            {isSpectator && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-white border-2 border-[#20406d] text-[11px] font-extrabold text-[#1D4ED8] shadow-[0_2px_0_rgba(18,40,74,0.2)]">
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Spectating</span>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onLeave}
            className="sk-tool-btn h-9 px-3 rounded-[7px] bg-white border-2 border-[#20406d] hover:bg-rose-50 hover:text-rose-700 hover:border-rose-700 text-[#1B2430] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-[0_2px_0_rgba(18,40,74,0.2)]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Leave</span>
          </button>
        </header>

        {/* Classic 2-Column Lobby: Left Settings, Right Players + Chat */}
        <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-3 items-stretch">
          {/* LEFT: Game Settings */}
          <RoomSettings
            settings={room.settings}
            playerCount={room.players.length}
            connectedCount={connectedCount}
            readyCount={readyCount}
            isHost={isHost}
            onUpdateSettings={onUpdateSettings}
            onStartGame={onStartGame}
          />

          {/* RIGHT: Players + Chat */}
          <div className="flex flex-col gap-3 min-w-0">
            <section className="sk-game-card overflow-hidden flex flex-col">
              <div className="px-3.5 py-2.5 bg-[#EFF6FF] border-b-2 border-[#D2E2F8] flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-base font-bold text-[#1B2430]">Players</h2>
                  <span className="text-xs font-mono-tabular font-bold text-[#526074]">
                    ({room.players.length}/{room.settings.maxPlayers})
                  </span>
                  {connectedCount >= 2 && (
                    <span
                      className={`text-[11px] font-bold px-1.5 py-0.5 rounded-[4px] border ${
                        readyCount === connectedCount
                          ? 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]'
                          : 'bg-[#FEF9C3] text-[#854D0E] border-[#FDE047]'
                      }`}
                    >
                      {readyCount}/{connectedCount} ready
                    </span>
                  )}
                </div>

                {me && !isHost && !isSpectator && (
                  <button
                    type="button"
                    onClick={onToggleReady}
                    className={`h-7 px-3 rounded-[6px] text-xs font-bold cursor-pointer transition-colors ${
                      me.isReady
                        ? 'sk-btn-green'
                        : 'bg-white border-2 border-[#C2CFE0] text-[#1B2430] hover:bg-[#E8F0FE]'
                    }`}
                  >
                    {me.isReady ? 'Ready!' : 'Mark Ready'}
                  </button>
                )}
              </div>

              <div className="p-3 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-[240px] overflow-y-auto ink-scroll">
                {room.players.map((p) => {
                  const avatar = p.avatar || { color: p.avatarColor, eyes: 0, mouth: 0 };
                  return (
                    <div
                      key={p.id}
                      className="relative bg-[#F8FAFC] border border-[#D4DEEC] rounded-[5px] p-2.5 flex flex-col items-center gap-1 text-center"
                    >
                      {p.isHost && (
                        <Crown
                          className="w-4 h-4 text-amber-500 fill-amber-400 absolute top-1.5 left-1.5"
                          aria-label="Room host"
                        />
                      )}
                      {isHost && p.id !== currentPlayerId && (
                        <button
                          type="button"
                          onClick={() => onKickPlayer(p.id)}
                          title={`Remove ${p.name}`}
                          aria-label={`Remove ${p.name}`}
                          className="absolute top-1 right-1 w-6 h-6 rounded-[3px] text-[#64748B] hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                        >
                          <UserX className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <CartoonAvatar avatar={avatar} size={46} muted={!p.connected} />
                      <span className="text-xs font-bold text-[#1B2430] truncate max-w-full">
                        {p.name}
                        {p.id === currentPlayerId ? ' (You)' : ''}
                      </span>
                      <span
                        className={`text-[10px] font-bold ${
                          !p.connected
                            ? 'text-amber-700'
                            : p.isHost
                              ? 'text-[#2D86F7]'
                              : p.isReady
                                ? 'text-[#289619]'
                                : 'text-[#64748B]'
                        }`}
                      >
                        {!p.connected
                          ? 'Reconnecting...'
                          : p.isHost
                            ? 'Host'
                            : p.isReady
                              ? 'Ready'
                              : 'Waiting'}
                      </span>
                    </div>
                  );
                })}
              </div>
              {connectedSpectators.length > 0 && (
                <div className="px-3 py-2 bg-[#F8FAFC] border-t-2 border-[#E2E8F0] flex flex-wrap items-center gap-1.5 text-[11px] text-[#475569]">
                  <span className="inline-flex items-center gap-1 font-extrabold text-[#1D4ED8] mr-1">
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Spectators ({connectedSpectators.length}):</span>
                  </span>
                  {connectedSpectators.map((s) => (
                    <span
                      key={s.id}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] bg-white border border-[#CBD5E1] font-semibold text-[#334155]"
                    >
                      <span>{s.name}</span>
                      {s.id === currentPlayerId && <span className="text-[#1D4ED8]">(You)</span>}
                      {isHost && (
                        <button
                          type="button"
                          onClick={() => onKickPlayer(s.id)}
                          title={`Remove spectator ${s.name}`}
                          aria-label={`Remove spectator ${s.name}`}
                          className="text-[#94A3B8] hover:text-rose-600 cursor-pointer"
                        >
                          <UserX className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              )}
            </section>

            {/* Lobby Chat */}
            <div className="flex-1 min-h-[190px] max-h-[260px] lg:max-h-[320px]">
              <ChatPanel
                messages={room.messages}
                onSend={onSendChat}
                phase={room.phase}
                isDrawer={false}
                hasGuessed={false}
                isSpectator={isSpectator}
                currentPlayerId={currentPlayerId}
              />
            </div>
          </div>
        </div>

        {/* Bottom Classic Invite Friends Bar */}
        <section className="sk-game-card p-3 flex flex-col sm:flex-row items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#1B2430]">
            <span>Invite your friends!</span>
            <button
              type="button"
              onClick={copyCode}
              title="Copy room code"
              className="h-8 px-2.5 rounded-[6px] bg-[#F3F6FB] border-2 border-[#C2CFE0] hover:bg-white font-mono-tabular text-sm font-bold text-[#1D4ED8] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>{room.code}</span>
              {copiedCode ? (
                <Check className="w-3.5 h-3.5 text-[#289619]" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#526074]" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto min-w-0">
            <input
              type="text"
              readOnly
              value={`${typeof window !== 'undefined' ? window.location.origin : ''}/?room=${room.code}`}
              aria-label="Invitation link"
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 min-w-0 sm:w-[300px] h-9 px-2.5 text-xs font-mono-tabular bg-[#F3F6FB] border-2 border-[#C2CFE0] rounded-[7px] text-[#334155] focus:outline-none focus:border-[#2D86F7]"
            />
            <button
              type="button"
              onClick={copyInviteLink}
              className="h-9 px-4 rounded-[7px] sk-btn-blue text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
