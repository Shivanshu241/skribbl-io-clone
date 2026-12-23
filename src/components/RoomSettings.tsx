import { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { GAME_MODES, LANGUAGES, ROOM_LIMITS, WORD_CATEGORIES } from '../shared/constants';
import type { RoomSettings as RoomSettingsType } from '../shared/types';

interface RoomSettingsProps {
  settings: RoomSettingsType;
  playerCount: number;
  connectedCount: number;
  readyCount?: number;
  isHost: boolean;
  onUpdateSettings: (next: Partial<RoomSettingsType>) => void;
  onStartGame: () => void;
}

const DRAW_TIME_PRESETS = [15, 30, 45, 60, 80, 90, 100, 120, 150, 180, 210, 240];

export function RoomSettings({
  settings,
  playerCount,
  connectedCount,
  readyCount = connectedCount,
  isHost,
  onUpdateSettings,
  onStartGame,
}: RoomSettingsProps) {
  const [customWordsDraft, setCustomWordsDraft] = useState(settings.customWords || '');
  const lastSentRef = useRef<string>(settings.customWords || '');
  const debounceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const incoming = settings.customWords || '';
    lastSentRef.current = incoming;
    setCustomWordsDraft(incoming);
  }, [settings.customWords]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) window.clearTimeout(debounceTimerRef.current);
    };
  }, []);

  const canStart = isHost && connectedCount >= 2;

  const drawTimeOptions = DRAW_TIME_PRESETS.includes(settings.drawTime)
    ? DRAW_TIME_PRESETS
    : [...DRAW_TIME_PRESETS, settings.drawTime].sort((a, b) => a - b);

  const flushCustomWords = (nextValue: string) => {
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (isHost && nextValue !== lastSentRef.current) {
      lastSentRef.current = nextValue;
      onUpdateSettings({ customWords: nextValue });
    }
  };

  const handleCustomWordsChange = (nextValue: string) => {
    setCustomWordsDraft(nextValue);
    if (!isHost) return;
    if (debounceTimerRef.current) window.clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = window.setTimeout(() => {
      flushCustomWords(nextValue);
    }, 300);
  };

  const handleCustomWordsBlur = () => {
    flushCustomWords(customWordsDraft);
  };

  const handleStartClick = () => {
    flushCustomWords(customWordsDraft);
    onStartGame();
  };

  return (
    <section
      className="sk-game-card overflow-hidden flex flex-col"
      aria-label="Game settings"
    >
      <div className="px-3.5 py-2.5 bg-[#EFF6FF] border-b-2 border-[#D2E2F8] flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold text-[#1B2430]">Game Settings</h2>
        <span className="text-[11px] font-extrabold text-[#1D4ED8] bg-white border border-[#BFDBFE] rounded-[4px] px-1.5 py-0.5">
          {isHost ? 'Host' : 'Locked'}
        </span>
      </div>

      <div className="p-3.5 space-y-2.5 text-sm">
        {/* Players */}
        <label className="grid grid-cols-[120px_1fr] items-center gap-2">
          <span className="font-semibold text-[#334155]">Players</span>
          <select
            value={settings.maxPlayers}
            disabled={!isHost}
            onChange={(e) => onUpdateSettings({ maxPlayers: Number(e.target.value) })}
            className="h-9 px-2.5 text-sm font-semibold bg-white border-2 border-[#C2CFE0] rounded-[7px] text-[#1B2430] disabled:bg-[#F3F6FB] disabled:text-[#64748B] focus:outline-none focus:border-[#2D86F7]"
          >
            {Array.from(
              { length: ROOM_LIMITS.MAX_PLAYERS - Math.max(ROOM_LIMITS.MIN_PLAYERS, playerCount) + 1 },
              (_, i) => Math.max(ROOM_LIMITS.MIN_PLAYERS, playerCount) + i
            ).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>

        {/* Language */}
        <label className="grid grid-cols-[120px_1fr] items-center gap-2">
          <span className="font-semibold text-[#334155]">Language</span>
          <select
            value={settings.language}
            disabled={!isHost}
            onChange={(e) => onUpdateSettings({ language: e.target.value })}
            className="h-9 px-2.5 text-sm font-semibold bg-white border-2 border-[#C2CFE0] rounded-[7px] text-[#1B2430] disabled:bg-[#F3F6FB] disabled:text-[#64748B] focus:outline-none focus:border-[#2D86F7]"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
        </label>

        {/* Word Category */}
        <label className="grid grid-cols-[120px_1fr] items-center gap-2">
          <span className="font-semibold text-[#334155]">Category</span>
          <select
            value={settings.wordCategory || 'All'}
            disabled={!isHost}
            onChange={(e) => onUpdateSettings({ wordCategory: e.target.value })}
            className="h-9 px-2.5 text-sm font-semibold bg-white border-2 border-[#C2CFE0] rounded-[7px] text-[#1B2430] disabled:bg-[#F3F6FB] disabled:text-[#64748B] focus:outline-none focus:border-[#2D86F7]"
          >
            {WORD_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </label>

        {/* Game Mode */}
        <div className="space-y-1">
          <label className="grid grid-cols-[120px_1fr] items-center gap-2">
            <span className="font-semibold text-[#334155]">Game mode</span>
            <select
              value={settings.gameMode || 'Normal'}
              disabled={!isHost}
              onChange={(e) => onUpdateSettings({ gameMode: e.target.value })}
              className="h-9 px-2.5 text-sm font-semibold bg-white border-2 border-[#C2CFE0] rounded-[7px] text-[#1B2430] disabled:bg-[#F3F6FB] disabled:text-[#64748B] focus:outline-none focus:border-[#2D86F7]"
            >
              {GAME_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {mode}
                </option>
              ))}
            </select>
          </label>
          {settings.gameMode === 'Hidden' && (
            <p className="text-[11px] font-semibold text-[#7C3AED] pl-[128px]">
              Hides blanks, letter counts, and hints from guessers.
            </p>
          )}
          {settings.gameMode === 'Combination' && (
            <p className="text-[11px] font-semibold text-[#0369A1] pl-[128px]">
              Draws funny two-word mashups from the active word list.
            </p>
          )}
        </div>

        {/* Draw time */}
        <label className="grid grid-cols-[120px_1fr] items-center gap-2">
          <span className="font-semibold text-[#334155]">Draw time</span>
          <select
            value={settings.drawTime}
            disabled={!isHost}
            onChange={(e) => onUpdateSettings({ drawTime: Number(e.target.value) })}
            className="h-9 px-2.5 text-sm font-mono-tabular font-semibold bg-white border-2 border-[#C2CFE0] rounded-[7px] text-[#1B2430] disabled:bg-[#F3F6FB] disabled:text-[#64748B] focus:outline-none focus:border-[#2D86F7]"
          >
            {drawTimeOptions.map((sec) => (
              <option key={sec} value={sec}>
                {sec}s
              </option>
            ))}
          </select>
        </label>

        {/* Rounds */}
        <label className="grid grid-cols-[120px_1fr] items-center gap-2">
          <span className="font-semibold text-[#334155]">Rounds</span>
          <select
            value={settings.rounds}
            disabled={!isHost}
            onChange={(e) => onUpdateSettings({ rounds: Number(e.target.value) })}
            className="h-9 px-2.5 text-sm font-mono-tabular font-semibold bg-white border-2 border-[#C2CFE0] rounded-[7px] text-[#1B2430] disabled:bg-[#F3F6FB] disabled:text-[#64748B] focus:outline-none focus:border-[#2D86F7]"
          >
            {Array.from(
              { length: ROOM_LIMITS.MAX_ROUNDS - ROOM_LIMITS.MIN_ROUNDS + 1 },
              (_, i) => ROOM_LIMITS.MIN_ROUNDS + i
            ).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>

        {/* Word count */}
        <label className="grid grid-cols-[120px_1fr] items-center gap-2">
          <span className="font-semibold text-[#334155]">Word count</span>
          <select
            value={settings.wordChoices}
            disabled={!isHost}
            onChange={(e) => onUpdateSettings({ wordChoices: Number(e.target.value) })}
            className="h-9 px-2.5 text-sm font-mono-tabular font-semibold bg-white border-2 border-[#C2CFE0] rounded-[7px] text-[#1B2430] disabled:bg-[#F3F6FB] disabled:text-[#64748B] focus:outline-none focus:border-[#2D86F7]"
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>

        {/* Room visibility */}
        <label className="grid grid-cols-[120px_1fr] items-center gap-2">
          <span className="font-semibold text-[#334155]">Visibility</span>
          <select
            value={settings.isPublic ? 'public' : 'private'}
            disabled={!isHost}
            onChange={(e) => onUpdateSettings({ isPublic: e.target.value === 'public' })}
            className="h-9 px-2.5 text-sm font-semibold bg-white border-2 border-[#C2CFE0] rounded-[7px] text-[#1B2430] disabled:bg-[#F3F6FB] disabled:text-[#64748B] focus:outline-none focus:border-[#2D86F7]"
          >
            <option value="private">Private (invite only)</option>
            <option value="public">Public room</option>
          </select>
        </label>

        {/* Custom Words */}
        <div className="pt-1 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="custom-words-area" className="text-xs font-bold text-[#334155]">
              Custom words
            </label>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#526074] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.useCustomWordsOnly}
                disabled={!isHost}
                onChange={(e) => onUpdateSettings({ useCustomWordsOnly: e.target.checked })}
                className="rounded border-[#C2CCD9] accent-[#2D86F7]"
              />
              <span>Use exclusively</span>
            </label>
          </div>
          <textarea
            id="custom-words-area"
            value={customWordsDraft}
            disabled={!isHost}
            onChange={(e) => handleCustomWordsChange(e.target.value)}
            onBlur={handleCustomWordsBlur}
            maxLength={ROOM_LIMITS.MAX_CUSTOM_WORDS_CHARS}
            rows={3}
            placeholder={
              isHost
                ? 'Type your custom words here, separated by commas...'
                : 'Custom words are hidden from players.'
            }
            className="w-full p-2 text-xs bg-white border-2 border-[#C2CFE0] rounded-[7px] text-[#1B2430] placeholder:text-[#7B8898] resize-none disabled:bg-[#F3F6FB] disabled:text-[#64748B] focus:outline-none focus:border-[#2D86F7]"
          />
        </div>

        {/* Start! button */}
        <div className="pt-1">
          {isHost ? (
            <>
              <button
                type="button"
                disabled={!canStart}
                onClick={handleStartClick}
                className="w-full h-11 rounded-[7px] sk-btn-green font-display text-xl font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>Start!</span>
              </button>
              {!canStart ? (
                <p className="text-[11px] font-semibold text-center text-[#526074] mt-1.5">
                  At least 2 players are required to start the game.
                </p>
              ) : readyCount === connectedCount ? (
                <p className="text-[11px] font-bold text-center text-[#166534] mt-1.5">
                  All {connectedCount} connected players are ready!
                </p>
              ) : (
                <p className="text-[11px] font-semibold text-center text-[#9A3412] mt-1.5">
                  {readyCount}/{connectedCount} players marked ready (host can start anytime).
                </p>
              )}
            </>
          ) : (
            <div className="h-10 rounded-[7px] bg-[#F3F6FB] border-2 border-[#CFD8E6] flex items-center justify-center text-xs font-bold text-[#526074]">
              Waiting for the host to start...
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
