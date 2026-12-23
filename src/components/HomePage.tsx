import { useState, type CSSProperties, type FormEvent } from 'react';
import {
  Eye,
  Globe,
  KeyRound,
  Lock,
  Play,
  RefreshCw,
  User,
  Users,
} from 'lucide-react';
import {
  DEFAULT_ROOM_SETTINGS,
  LANGUAGES,
  ROOM_LIMITS,
} from '../shared/constants';
import type { AvatarConfig, PublicRoomListing, RoomSettings } from '../shared/types';
import { AvatarSelector, CartoonAvatar } from './AvatarSelector';
import { HowToPlay } from './HowToPlay';

interface HomePageProps {
  initialName: string;
  initialAvatar: AvatarConfig;
  initialLanguage: string;
  initialJoinCode: string;
  publicRooms: PublicRoomListing[];
  connected: boolean;
  busy: boolean;
  error: string | null;
  onQuickPlay: (name: string, avatar: AvatarConfig, language: string) => void;
  onCreatePrivateRoom: (name: string, avatar: AvatarConfig, settings: RoomSettings) => void;
  onJoinRoom: (code: string, name: string, avatar: AvatarConfig, asSpectator?: boolean) => void;
  onRefreshRooms: () => void;
}

// 8 distinct expressive avatars showcasing every eye and mouth variant in a neat row
const SHOWCASE_AVATARS: AvatarConfig[] = [
  { color: '#EF4444', eyes: 0, mouth: 0 },
  { color: '#F97316', eyes: 2, mouth: 2 },
  { color: '#EAB308', eyes: 4, mouth: 3 },
  { color: '#22C55E', eyes: 1, mouth: 1 },
  { color: '#06B6D4', eyes: 6, mouth: 4 },
  { color: '#3B82F6', eyes: 5, mouth: 5 },
  { color: '#8B5CF6', eyes: 3, mouth: 6 },
  { color: '#EC4899', eyes: 7, mouth: 7 },
];

const AVATAR_IDLE_TIMING = [
  { tilt: -2.6, dur: 3.1, delay: 0.0, blinkDelay: 0.9, blinkDur: 4.8 },
  { tilt: 2.2, dur: 3.5, delay: 0.4, blinkDelay: 2.1, blinkDur: 5.4 },
  { tilt: -2.0, dur: 3.3, delay: 0.8, blinkDelay: 1.4, blinkDur: 5.1 },
  { tilt: 2.8, dur: 2.9, delay: 0.2, blinkDelay: 2.8, blinkDur: 4.6 },
  { tilt: -2.4, dur: 3.6, delay: 1.0, blinkDelay: 0.4, blinkDur: 5.6 },
  { tilt: 2.1, dur: 3.2, delay: 0.6, blinkDelay: 3.2, blinkDur: 5.0 },
  { tilt: -2.7, dur: 3.4, delay: 1.2, blinkDelay: 1.7, blinkDur: 4.9 },
  { tilt: 2.5, dur: 3.0, delay: 0.5, blinkDelay: 2.5, blinkDur: 5.3 },
];

const LOGO_LETTERS: Array<{
  ch: string;
  color: string;
  y: number;
  yAlt: number;
  rotate: number;
  rotateAlt: number;
  dur: number;
  delay: number;
}> = [
  { ch: 's', color: '#EF4444', y: -3, yAlt: 3, rotate: -7, rotateAlt: -2, dur: 3.1, delay: 0.0 },
  { ch: 'k', color: '#F97316', y: 4, yAlt: -2, rotate: 5, rotateAlt: 1, dur: 3.4, delay: 0.22 },
  { ch: 'r', color: '#FACC15', y: -4, yAlt: 2, rotate: -5, rotateAlt: 1, dur: 2.9, delay: 0.45 },
  { ch: 'i', color: '#22C55E', y: 3, yAlt: -3, rotate: 4, rotateAlt: -2, dur: 3.3, delay: 0.15 },
  { ch: 'b', color: '#06B6D4', y: -3, yAlt: 3, rotate: -6, rotateAlt: -1, dur: 3.5, delay: 0.58 },
  { ch: 'b', color: '#3B82F6', y: 4, yAlt: -2, rotate: 6, rotateAlt: 2, dur: 3.0, delay: 0.32 },
  { ch: 'l', color: '#8B5CF6', y: -4, yAlt: 2, rotate: -5, rotateAlt: 0, dur: 3.2, delay: 0.72 },
  { ch: '.', color: '#FFFFFF', y: 5, yAlt: 1, rotate: -4, rotateAlt: 6, dur: 2.8, delay: 0.4 },
  { ch: 'i', color: '#EC4899', y: -3, yAlt: 3, rotate: 5, rotateAlt: 0, dur: 3.4, delay: 0.12 },
  { ch: 'o', color: '#F59E0B', y: 3, yAlt: -3, rotate: -6, rotateAlt: 1, dur: 3.1, delay: 0.52 },
];

function PencilIllustration() {
  return (
    <svg
      viewBox="0 0 84 84"
      className="sk-logo-pencil w-[40px] h-[40px] sm:w-[58px] sm:h-[58px] shrink-0 overflow-visible drop-shadow-[0_4px_0_rgba(18,38,70,0.28)]"
      aria-hidden="true"
    >
      {/* Playful hand-drawn ink trail */}
      <path
        d="M8 70 Q15 61 21 68 T32 69"
        fill="none"
        stroke="#1B2430"
        strokeWidth="3.5"
        strokeLinecap="round"
        opacity="0.35"
      />
      <g transform="rotate(42 44 40)">
        {/* Pink eraser */}
        <rect x="33" y="4" width="22" height="13" rx="5" fill="#F472B6" stroke="#1B2430" strokeWidth="3.4" />
        {/* Metal ferrule */}
        <rect x="33" y="14" width="22" height="9" fill="#CBD5E1" stroke="#1B2430" strokeWidth="3.4" />
        <line x1="34" y1="18.5" x2="54" y2="18.5" stroke="#64748B" strokeWidth="2" />
        {/* Yellow pencil body */}
        <rect x="33" y="23" width="22" height="36" fill="#FACC15" stroke="#1B2430" strokeWidth="3.4" />
        {/* Subtle vertical pencil facets */}
        <line x1="40.5" y1="24" x2="40.5" y2="58" stroke="#EAB308" strokeWidth="2" />
        <line x1="47.5" y1="24" x2="47.5" y2="58" stroke="#FEF08A" strokeWidth="2" />
        {/* Sharpened wood cone */}
        <path d="M33 59 L44 77 L55 59 Z" fill="#FDE68A" stroke="#1B2430" strokeWidth="3.4" strokeLinejoin="round" />
        {/* Graphite tip */}
        <path d="M40.3 70.8 L44 77 L47.7 70.8 Z" fill="#1B2430" stroke="#1B2430" strokeWidth="1.2" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

/* Hand-drawn decorative header icons for About / News */
function PaletteIcon() {
  return (
    <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" aria-hidden="true">
      <path
        d="M14 3C7.6 3 2.8 7.5 2.8 13.4c0 5.4 4.1 9.8 9.2 9.8 1.5 0 2.6-.9 2.6-2.2 0-.6-.2-1.1-.6-1.6-.4-.4-.6-.9-.6-1.4 0-1.2 1-2.1 2.2-2.1h2.4c4 0 7.2-3 7.2-6.8C25.2 5.9 20.2 3 14 3z"
        fill="#FEF3C7"
        stroke="#1B2430"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <circle cx="9.2" cy="10.2" r="2" fill="#EF4444" stroke="#1B2430" strokeWidth="1.2" />
      <circle cx="14.5" cy="7.8" r="2" fill="#3B82F6" stroke="#1B2430" strokeWidth="1.2" />
      <circle cx="19.6" cy="10.4" r="2" fill="#22C55E" stroke="#1B2430" strokeWidth="1.2" />
      <circle cx="8.6" cy="15.8" r="2" fill="#A855F7" stroke="#1B2430" strokeWidth="1.2" />
    </svg>
  );
}

function SparkBadgeIcon() {
  return (
    <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" aria-hidden="true">
      <path
        d="M14 2.5l3.1 6.7 7.4.8-5.5 5.1 1.5 7.3L14 18.8l-6.5 3.6 1.5-7.3-5.5-5.1 7.4-.8z"
        fill="#4ADE80"
        stroke="#1B2430"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="14" cy="13.5" r="2.2" fill="#FEF08A" />
    </svg>
  );
}

/* Original colorful inline SVG icons for the real implemented features list */
const NEWS_FEATURES: Array<{
  title: string;
  description: string;
  accent: string;
  icon: 'brush' | 'avatar' | 'rooms' | 'globe' | 'settings' | 'bolt';
}> = [
  {
    title: 'Drawing Tools',
    description:
      'Brush, eraser, flood fill, 22-color palette, 4 brush sizes, undo, clear, and PNG download.',
    accent: '#EF4444',
    icon: 'brush',
  },
  {
    title: 'Cartoon Avatar Creator',
    description: 'Mix 15 colors, 8 expressive eye styles, and 8 mouths, or roll the random dice.',
    accent: '#F97316',
    icon: 'avatar',
  },
  {
    title: 'Public & Private Rooms',
    description:
      'Jump into quick-play matchmaking or host private rooms with 6-character invite codes and links.',
    accent: '#2D86F7',
    icon: 'rooms',
  },
  {
    title: '7 Word Languages',
    description:
      'English, Spanish, French, German, Portuguese, Italian, and Hindi with accent-friendly guess matching.',
    accent: '#22C55E',
    icon: 'globe',
  },
  {
    title: 'Custom Words & Game Settings',
    description:
      'Customize rounds, draw time, word count, max players, and custom-word-only private games.',
    accent: '#8B5CF6',
    icon: 'settings',
  },
  {
    title: 'Live Multiplayer Controls',
    description:
      'Server-synced countdown timers, gradual letter hints, close-guess alerts, and spoiler-safe post-guess chat.',
    accent: '#0EA5E9',
    icon: 'bolt',
  },
];

function FeatureIcon({ type, accent }: { type: (typeof NEWS_FEATURES)[number]['icon']; accent: string }) {
  return (
    <span
      className="w-8 h-8 rounded-[7px] border-2 border-[#1B2430]/15 flex items-center justify-center shrink-0 mt-0.5"
      style={{ backgroundColor: `${accent}18` }}
      aria-hidden="true"
    >
      {type === 'brush' && (
        <svg viewBox="0 0 24 24" className="w-4.5 h-4.5">
          <path d="M18.5 3.5l2 2-9.2 9.2-3 .8.8-3z" fill="#FACC15" stroke="#1B2430" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M8.3 15.5c-2.2-.2-3.8 1.2-4 3.5 2-.1 3.9-.8 4.4-2.6z" fill="#EF4444" stroke="#1B2430" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      )}
      {type === 'avatar' && (
        <svg viewBox="0 0 24 24" className="w-4.5 h-4.5">
          <circle cx="12" cy="12" r="8.5" fill="#FDBA74" stroke="#1B2430" strokeWidth="1.8" />
          <circle cx="9.2" cy="10.2" r="1.3" fill="#1B2430" />
          <circle cx="14.8" cy="10.2" r="1.3" fill="#1B2430" />
          <path d="M8.5 14.2c1.2 1.8 5.8 1.8 7 0" fill="none" stroke="#1B2430" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      )}
      {type === 'rooms' && (
        <svg viewBox="0 0 24 24" className="w-4.5 h-4.5">
          <rect x="4" y="6" width="16" height="12" rx="3" fill="#93C5FD" stroke="#1B2430" strokeWidth="1.8" />
          <path d="M9 12h6M12 9.5v5" stroke="#1B2430" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      )}
      {type === 'globe' && (
        <svg viewBox="0 0 24 24" className="w-4.5 h-4.5">
          <circle cx="12" cy="12" r="8.5" fill="#86EFAC" stroke="#1B2430" strokeWidth="1.8" />
          <ellipse cx="12" cy="12" rx="3.8" ry="8.3" fill="none" stroke="#1B2430" strokeWidth="1.5" />
          <line x1="4" y1="12" x2="20" y2="12" stroke="#1B2430" strokeWidth="1.5" />
        </svg>
      )}
      {type === 'settings' && (
        <svg viewBox="0 0 24 24" className="w-4.5 h-4.5">
          <line x1="5" y1="8" x2="19" y2="8" stroke="#1B2430" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="9.5" cy="8" r="2.5" fill="#C4B5FD" stroke="#1B2430" strokeWidth="1.6" />
          <line x1="5" y1="16" x2="19" y2="16" stroke="#1B2430" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="15" cy="16" r="2.5" fill="#FDE047" stroke="#1B2430" strokeWidth="1.6" />
        </svg>
      )}
      {type === 'bolt' && (
        <svg viewBox="0 0 24 24" className="w-4.5 h-4.5">
          <path d="M13 3L5.5 13h5.5l-1 8L18.5 10.5H13z" fill="#7DD3FC" stroke="#1B2430" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}

export function HomePage({
  initialName,
  initialAvatar,
  initialLanguage,
  initialJoinCode,
  publicRooms,
  connected,
  busy,
  error,
  onQuickPlay,
  onCreatePrivateRoom,
  onJoinRoom,
  onRefreshRooms,
}: HomePageProps) {
  const [name, setName] = useState(initialName);
  const [avatar, setAvatar] = useState<AvatarConfig>(initialAvatar);
  const [language, setLanguage] = useState(initialLanguage || 'English');
  const [joinCode, setJoinCode] = useState(initialJoinCode);
  const [joinAsSpectator, setJoinAsSpectator] = useState(false);

  const trimmedName = name.trim();
  const effectiveName = trimmedName.length >= ROOM_LIMITS.MIN_NAME_LENGTH ? trimmedName : '';

  const handlePlay = (e: FormEvent) => {
    e.preventDefault();
    if (busy || !connected) return;
    const playName = effectiveName || `Player${Math.floor(10 + Math.random() * 89)}`;
    if (!effectiveName) setName(playName);
    onQuickPlay(playName, avatar, language);
  };

  const handleCreatePrivate = () => {
    if (busy || !connected) return;
    const playName = effectiveName || `Player${Math.floor(10 + Math.random() * 89)}`;
    if (!effectiveName) setName(playName);
    onCreatePrivateRoom(playName, avatar, {
      ...DEFAULT_ROOM_SETTINGS,
      isPublic: false,
      language,
    });
  };

  const handleJoinByCode = (e: FormEvent) => {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (code.length < 4 || busy || !connected) return;
    const playName = effectiveName || `Player${Math.floor(10 + Math.random() * 89)}`;
    if (!effectiveName) setName(playName);
    onJoinRoom(code, playName, avatar, joinAsSpectator);
  };

  return (
    <div className="min-h-screen skribbl-bg overflow-x-hidden flex flex-col items-center justify-start py-6 sm:py-8 px-3 sm:px-6">
      <div className="w-full max-w-[960px] flex flex-col items-center gap-5 sm:gap-6">
        {/* Hand-drawn animated zigzag skribbl.io Logo + Pencil + 8-Avatar Row */}
        <header className="flex flex-col items-center gap-3 select-none w-full max-w-full">
          <div className="sk-logo-wrap inline-flex items-center justify-center flex-nowrap gap-1 sm:gap-2 max-w-full">
            <h1
              aria-label="skribbl.io"
              className="font-display font-bold text-[clamp(2.25rem,9.2vw,5rem)] leading-none tracking-[-0.025em] inline-flex items-center flex-nowrap whitespace-nowrap"
            >
              {LOGO_LETTERS.map((letter, idx) => (
                <span
                  key={`${letter.ch}-${idx}`}
                  aria-hidden="true"
                  className={`sk-letter-anim ${letter.ch === '.' ? 'mx-[0.01em]' : ''}`}
                  style={
                    {
                      color: letter.color,
                      WebkitTextStroke: '3px #1B2430',
                      paintOrder: 'stroke fill',
                      textShadow: '2px 5px 0 rgba(18,38,70,0.34)',
                      '--sk-y': `${letter.y}px`,
                      '--sk-y-alt': `${letter.yAlt}px`,
                      '--sk-rot': `${letter.rotate}deg`,
                      '--sk-rot-alt': `${letter.rotateAlt}deg`,
                      '--sk-dur': `${letter.dur}s`,
                      '--sk-delay': `${letter.delay}s`,
                    } as CSSProperties
                  }
                >
                  {letter.ch}
                </span>
              ))}
            </h1>
            <PencilIllustration />
          </div>

          {/* Neat single horizontal row of 8 distinct animated cartoon avatars */}
          <div
            className="flex items-center justify-center flex-nowrap gap-1 min-[420px]:gap-2 sm:gap-2.5 max-w-full px-1 pt-1"
            role="group"
            aria-label="Quick avatar presets"
          >
            {SHOWCASE_AVATARS.map((av, i) => {
              const timing = AVATAR_IDLE_TIMING[i];
              const isSelected =
                av.color.toUpperCase() === avatar.color.toUpperCase() &&
                av.eyes === avatar.eyes &&
                av.mouth === avatar.mouth;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => setAvatar(av)}
                  title={`Use preset avatar ${i + 1}`}
                  aria-label={`Use preset avatar ${i + 1}`}
                  aria-pressed={isSelected}
                  style={
                    {
                      '--sk-tilt': `${timing.tilt}deg`,
                      '--sk-dur': `${timing.dur}s`,
                      '--sk-delay': `${timing.delay}s`,
                    } as CSSProperties
                  }
                  className={`sk-avatar-idle sk-avatar-bounce rounded-full p-0.5 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                    isSelected ? 'ring-2 ring-white bg-white/30' : ''
                  }`}
                >
                  <CartoonAvatar
                    avatar={av}
                    size={34}
                    idleBlink
                    blinkDelay={timing.blinkDelay}
                    blinkDuration={timing.blinkDur}
                    className="w-[28px] h-[28px] min-[390px]:w-[34px] min-[390px]:h-[34px] sm:w-[46px] sm:h-[46px] drop-shadow-[0_3px_0_rgba(18,38,70,0.22)]"
                  />
                </button>
              );
            })}
          </div>
        </header>

        {/* Central Playful Game Panel */}
        <main className="w-full max-w-[440px] sk-panel-hero p-4 sm:p-5">
          <form onSubmit={handlePlay} className="space-y-3.5">
            {/* Name + Language Row */}
            <div className="grid grid-cols-[minmax(0,1fr)_118px] sm:grid-cols-[minmax(0,1fr)_138px] gap-2.5">
              <div className="relative min-w-0">
                <User
                  className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={ROOM_LIMITS.MAX_NAME_LENGTH}
                  placeholder="Enter your name"
                  aria-label="Player name"
                  className="w-full min-w-0 h-11 pl-9 pr-3 text-sm font-bold bg-[#F8FAFC] border-2 border-[#C2CFE0] rounded-[6px] text-[#1B2430] placeholder:text-[#7A889B] placeholder:font-semibold focus:bg-white focus:outline-none focus:border-[#2D86F7] focus:ring-2 focus:ring-[#2D86F7]/20 transition-colors"
                />
              </div>

              <div className="relative min-w-0">
                <Globe
                  className="w-4 h-4 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  aria-label="Language"
                  className="w-full min-w-0 h-11 pl-8 pr-2 text-sm font-bold bg-[#F8FAFC] border-2 border-[#C2CFE0] rounded-[6px] text-[#1B2430] focus:bg-white focus:outline-none focus:border-[#2D86F7] focus:ring-2 focus:ring-[#2D86F7]/20 cursor-pointer transition-colors"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Avatar Customizer */}
            <AvatarSelector value={avatar} onChange={setAvatar} />

            {/* Error message */}
            {error && (
              <div
                role="alert"
                className="text-xs font-bold text-rose-800 bg-rose-50 border-2 border-rose-200 rounded-[6px] px-3 py-2"
              >
                {error}
              </div>
            )}

            {/* Prominent Play! & Create Private Room Buttons */}
            <div className="space-y-2.5 pt-0.5">
              <button
                type="submit"
                disabled={!connected || busy}
                className="w-full h-[54px] rounded-[7px] sk-btn-green font-display text-[1.6rem] font-bold tracking-wide inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F7A11] focus-visible:ring-offset-2"
              >
                <Play className="w-5 h-5 fill-current shrink-0" aria-hidden="true" />
                <span>{busy ? 'Joining...' : 'Play!'}</span>
              </button>

              <button
                type="button"
                onClick={handleCreatePrivate}
                disabled={!connected || busy}
                className="w-full h-11 rounded-[7px] sk-btn-blue font-display text-lg font-bold tracking-wide inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#164B98] focus-visible:ring-offset-2"
              >
                <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Create Private Room</span>
              </button>
            </div>
          </form>

          {/* Always-visible, clear Room-Code Join bar */}
          <div className="mt-4 pt-3.5 border-t border-[#DCE5F1]">
            <label
              htmlFor="join-room-code"
              className="flex items-center gap-1.5 text-xs font-bold text-[#42526A] mb-2"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#2D86F7]" aria-hidden="true" />
              <span>Join a friend&apos;s room with a code</span>
            </label>
            <form onSubmit={handleJoinByCode} className="flex items-center gap-2">
              <input
                id="join-room-code"
                type="text"
                value={joinCode}
                onChange={(e) =>
                  setJoinCode(
                    e.target.value
                      .toUpperCase()
                      .replace(/[^A-Z0-9]/g, '')
                      .slice(0, 8)
                  )
                }
                placeholder="e.g. K7M4PX"
                aria-label="Room code"
                className="flex-1 min-w-0 h-10 px-3 text-sm font-mono-tabular font-bold uppercase tracking-wider bg-[#F8FAFC] border-2 border-[#C2CFE0] rounded-[6px] text-[#1B2430] placeholder:font-sans placeholder:tracking-normal placeholder:font-medium placeholder:text-xs placeholder:text-[#7A889B] focus:bg-white focus:outline-none focus:border-[#2D86F7] focus:ring-2 focus:ring-[#2D86F7]/20"
              />
              <button
                type="submit"
                disabled={joinCode.trim().length < 4 || !connected || busy}
                className="h-10 px-4 rounded-[6px] sk-btn-blue text-sm font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#164B98]"
              >
                {joinAsSpectator ? 'Watch' : 'Join'}
              </button>
            </form>
            <label className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#526074] cursor-pointer">
              <input
                type="checkbox"
                checked={joinAsSpectator}
                onChange={(e) => setJoinAsSpectator(e.target.checked)}
                className="rounded border-[#C2CFE0] accent-[#2D86F7]"
              />
              <span>Join as spectator (watch without drawing or guessing)</span>
            </label>
          </div>
        </main>

        {/* Open Public Rooms (shown cleanly when rooms exist) */}
        {publicRooms.length > 0 && (
          <section className="w-full max-w-[920px] sk-panel overflow-hidden shadow-[0_4px_0_rgba(18,40,74,0.18)]">
            <div className="px-4 py-2.5 bg-[#F3F6FB] border-b border-[#CFD8E6] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#1B2430]">
                <Users className="w-4 h-4 text-[#2D86F7]" aria-hidden="true" />
                <span>Open Public Rooms ({publicRooms.length})</span>
              </div>
              <button
                type="button"
                onClick={onRefreshRooms}
                aria-label="Refresh public rooms"
                className="text-xs font-bold text-[#2D86F7] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Refresh
              </button>
            </div>
            <div className="divide-y divide-[#E8EEF5] max-h-[176px] overflow-y-auto ink-scroll">
              {publicRooms.map((r) => {
                const full = r.playerCount >= r.maxPlayers;
                const nonDefaultMode = r.gameMode && r.gameMode !== 'Normal';
                const nonDefaultCat = r.wordCategory && r.wordCategory !== 'All';
                return (
                  <div
                    key={r.code}
                    className="px-3.5 sm:px-4 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-3 gap-y-2 text-xs hover:bg-[#F8FAFC]"
                  >
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0 font-bold text-[#1B2430]">
                      <span className="font-mono-tabular text-[#2D86F7] shrink-0">{r.code}</span>
                      <span className="text-[#94A3B8]" aria-hidden="true">·</span>
                      <span className="truncate">{r.hostName}&apos;s room</span>
                      <span className="text-[#94A3B8] hidden sm:inline" aria-hidden="true">·</span>
                      <span className="text-[#526074] font-semibold hidden sm:inline shrink-0">
                        {r.language}
                      </span>
                      {nonDefaultMode && (
                        <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-[4px] bg-[#F3E8FF] text-[#6D28D9] border border-[#DDD6FE]">
                          {r.gameMode}
                        </span>
                      )}
                      {nonDefaultCat && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-[4px] bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]">
                          {r.wordCategory}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto shrink-0">
                      <span className="font-mono-tabular text-[#526074] font-semibold">
                        {r.playerCount}/{r.maxPlayers}
                        {typeof r.spectatorCount === 'number' && r.spectatorCount > 0 && (
                          <span className="text-[#1D4ED8]"> +{r.spectatorCount}👁</span>
                        )}{' '}
                        · {r.rounds}R · {r.drawTime}s
                        <span className="sm:hidden"> · {r.language}</span>
                      </span>
                      <button
                        type="button"
                        disabled={!connected || busy}
                        onClick={() => {
                          const playName =
                            effectiveName || `Viewer${Math.floor(10 + Math.random() * 89)}`;
                          if (!effectiveName) setName(playName);
                          onJoinRoom(r.code, playName, avatar, true);
                        }}
                        title="Watch as spectator"
                        aria-label={`Spectate room ${r.code}`}
                        className="h-9 px-2.5 rounded-[6px] bg-white border-2 border-[#C2CFE0] hover:bg-[#EFF6FF] hover:border-[#2D86F7] text-[#1D4ED8] text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Watch</span>
                      </button>
                      <button
                        type="button"
                        disabled={full || !connected || busy}
                        onClick={() => {
                          const playName =
                            effectiveName || `Player${Math.floor(10 + Math.random() * 89)}`;
                          if (!effectiveName) setName(playName);
                          onJoinRoom(r.code, playName, avatar, false);
                        }}
                        className="h-9 px-3.5 rounded-[6px] sk-btn-green text-xs font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        {full ? 'Full' : 'Join'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Official-style three-column homepage information section */}
        <section
          aria-label="About and features"
          className="w-full max-w-[960px] grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 items-start gap-3"
        >
          {/* About Panel */}
          <article className="sk-panel w-full overflow-hidden shadow-[0_5px_0_rgba(18,40,74,0.18)] flex flex-col">
            <div className="px-4 py-3 bg-[#EFF6FF] border-b border-[#D2E2F8] flex items-center gap-2.5">
              <PaletteIcon />
              <h2 className="font-display text-xl font-bold text-[#1B2430] tracking-tight">
                About
              </h2>
            </div>
            <div className="p-4 sm:p-5 text-[14px] leading-relaxed text-[#42526A] space-y-3 flex-1">
              <p>
                <strong className="text-[#1B2430]">skribbl.io</strong> is a free online multiplayer
                drawing and guessing game you can play right in your browser with friends or public
                lobbies.
              </p>
              <p>
                Games run in fast, round-based turns. Every round, one player sketches a secret word
                on the shared canvas while everyone else races to type the correct guess in chat to
                earn points.
              </p>
              <p>
                The player with the highest total score when the final round ends takes the crown!
              </p>
            </div>
          </article>

          {/* Scrollable News Panel (implemented features only) */}
          <article className="sk-panel w-full overflow-hidden shadow-[0_5px_0_rgba(18,40,74,0.18)] flex flex-col">
            <div className="px-4 py-3 bg-[#F0FDF4] border-b border-[#CBEFD8] flex items-center gap-2.5">
              <SparkBadgeIcon />
              <h2 className="font-display text-xl font-bold text-[#1B2430] tracking-tight">
                News
              </h2>
            </div>
            <ul
              aria-label="Included game features"
              className="p-3 sm:p-4 max-h-[520px] md:max-h-[360px] lg:max-h-[520px] overflow-y-auto ink-scroll space-y-2.5 divide-y divide-[#EEF2F7]"
            >
              {NEWS_FEATURES.map((item) => (
                <li
                  key={item.title}
                  className="flex items-start gap-3 pt-2.5 first:pt-0"
                >
                  <FeatureIcon type={item.icon} accent={item.accent} />
                  <div className="min-w-0">
                    <h3 className="font-display text-[15px] font-bold text-[#1B2430] leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-[13px] leading-snug text-[#475569]">
                      {item.description}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </article>

          <div className="w-full md:col-span-2 lg:col-span-1">
            {/* Connected 6-step illustrated animated How to Play guide */}
            <HowToPlay />
          </div>
        </section>

        {/* Quiet, balanced footer with live server connection */}
        <footer className="w-full max-w-[920px] pt-1 pb-3 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs font-semibold text-white/95 drop-shadow-[0_1px_1px_rgba(18,38,70,0.28)]">
          <span>skribbl.io — Multiplayer Drawing &amp; Guessing</span>
          <span className="inline-flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${connected ? 'bg-[#5CE83E]' : 'bg-amber-300'}`}
              aria-hidden="true"
            />
            <span>{connected ? 'Connected to live game server' : 'Connecting to server...'}</span>
          </span>
        </footer>
      </div>
    </div>
  );
}
