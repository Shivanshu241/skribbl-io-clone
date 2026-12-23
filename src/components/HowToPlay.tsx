import { useState, type CSSProperties } from 'react';
import { ChevronLeft, ChevronRight, HelpCircle } from 'lucide-react';

/* Reusable tiny cartoon face matching the app's original avatar style */
function MiniAvatar({
  x,
  y,
  r = 14,
  color,
  mood = 'happy',
  delay = 0,
  dur = 2.8,
}: {
  x: number;
  y: number;
  r?: number;
  color: string;
  mood?: 'happy' | 'excited' | 'think' | 'wink';
  delay?: number;
  dur?: number;
}) {
  const eyeOffX = r * 0.34;
  const eyeY = y - r * 0.14;
  const eyeR = Math.max(1.5, r * 0.13);
  return (
    <g
      className="htp-hop"
      style={{ '--htp-delay': `${delay}s`, '--htp-dur': `${dur}s` } as CSSProperties}
    >
      <circle cx={x} cy={y} r={r} fill={color} stroke="#1B2430" strokeWidth="2.1" />
      <circle
        cx={x - r * 0.28}
        cy={y - r * 0.34}
        r={r * 0.22}
        fill="#FFFFFF"
        opacity="0.28"
      />
      {/* Eyes */}
      {mood === 'wink' ? (
        <>
          <circle cx={x - eyeOffX} cy={eyeY} r={eyeR} fill="#1B2430" />
          <path
            d={`M${x + eyeOffX - 2.6} ${eyeY} q2.6 -2.4 5.2 0`}
            fill="none"
            stroke="#1B2430"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <circle cx={x - eyeOffX} cy={eyeY} r={eyeR} fill="#1B2430" />
          <circle cx={x + eyeOffX} cy={eyeY} r={eyeR} fill="#1B2430" />
        </>
      )}
      {/* Mouth */}
      {mood === 'excited' ? (
        <path
          d={`M${x - r * 0.34} ${y + r * 0.22} h${r * 0.68} a${r * 0.34} ${r * 0.32} 0 0 1 -${r * 0.68} 0z`}
          fill="#FFFFFF"
          stroke="#1B2430"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      ) : mood === 'think' ? (
        <line
          x1={x - r * 0.25}
          y1={y + r * 0.32}
          x2={x + r * 0.25}
          y2={y + r * 0.26}
          stroke="#1B2430"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      ) : (
        <path
          d={`M${x - r * 0.3} ${y + r * 0.22} q${r * 0.3} ${r * 0.28} ${r * 0.6} 0`}
          fill="none"
          stroke="#1B2430"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      )}
    </g>
  );
}

/* Step 1: Enter or Join a Game */
function JoinRoomScene() {
  return (
    <svg viewBox="0 0 260 124" className="w-full h-auto" aria-hidden="true">
      {/* Room frame background */}
      <rect x="6" y="6" width="248" height="112" rx="10" fill="#EFF6FF" stroke="#20406d" strokeWidth="2.2" />
      {/* Mini lobby card */}
      <rect x="96" y="18" width="144" height="88" rx="8" fill="#FFFFFF" stroke="#20406d" strokeWidth="2" />
      <rect x="96" y="18" width="144" height="22" rx="6" fill="#DBEAFE" />
      <line x1="96" y1="40" x2="240" y2="40" stroke="#93C5FD" strokeWidth="1.6" />
      <text x="110" y="33" fill="#1E40AF" fontSize="9.5" fontWeight="800" fontFamily="Fredoka, sans-serif">
        ROOM:
      </text>
      <text x="148" y="33" fill="#1D4ED8" fontSize="9.5" fontWeight="800" fontFamily="JetBrains Mono, monospace">
        K7M4PX
      </text>
      {/* Waiting friends inside lobby */}
      <MiniAvatar x={140} y={66} r={14} color="#22C55E" mood="happy" delay={0.3} />
      <MiniAvatar x={178} y={66} r={14} color="#8B5CF6" mood="wink" delay={0.7} />
      <MiniAvatar x={216} y={66} r={14} color="#EC4899" mood="happy" delay={1.0} />
      {/* Invite link bar cue */}
      <rect x="114" y="88" width="108" height="11" rx="4" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1.3" />
      <text x="168" y="96.5" textAnchor="middle" fill="#64748B" fontSize="7" fontWeight="700" fontFamily="Nunito, sans-serif">
        Invite friends with code!
      </text>
      {/* Entering player hopping toward green Play! door */}
      <MiniAvatar x={38} y={50} r={16} color="#F97316" mood="excited" delay={0} dur={2.2} />
      {/* Play button badge */}
      <rect x="18" y="75" width="58" height="24" rx="6" fill="#3BC427" stroke="#1F7A11" strokeWidth="2" />
      <text x="47" y="91" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="800" fontFamily="Fredoka, sans-serif">
        Play!
      </text>
      {/* Curved entry arrow */}
      <path d="M58 46 Q78 36 92 48" fill="none" stroke="#2D86F7" strokeWidth="2.6" strokeLinecap="round" strokeDasharray="4 3" />
      <path d="M86 41 L94 49 L84 51" fill="none" stroke="#2D86F7" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* Step 2: Choose a Word (3 real illustrated word cards — APPLE selected!) */
function ChooseWordScene() {
  return (
    <svg viewBox="0 0 260 124" className="w-full h-auto" aria-hidden="true">
      <rect x="6" y="6" width="248" height="112" rx="10" fill="#FEFCE8" stroke="#20406d" strokeWidth="2.2" />
      {/* Timer pill top-right */}
      <rect x="206" y="14" width="38" height="18" rx="9" fill="#FFFFFF" stroke="#20406d" strokeWidth="1.8" />
      <text x="225" y="26.5" textAnchor="middle" fill="#D97706" fontSize="9.5" fontWeight="800" fontFamily="JetBrains Mono, monospace">
        15s
      </text>
      {/* Drawer avatar choosing */}
      <MiniAvatar x={34} y={36} r={14} color="#F97316" mood="think" delay={0.1} dur={3.1} />
      <text x="56" y="28" fill="#1B2430" fontSize="9.5" fontWeight="800" fontFamily="Fredoka, sans-serif">
        Your turn!
      </text>
      <text x="56" y="40" fill="#64748B" fontSize="8" fontWeight="700" fontFamily="Nunito, sans-serif">
        Pick a word to draw
      </text>

      {/* Card 1: CAT */}
      <g transform="rotate(-4 48 84)">
        <rect x="18" y="54" width="62" height="54" rx="7" fill="#FFFFFF" stroke="#20406d" strokeWidth="1.9" />
        {/* Tiny cat doodle */}
        <circle cx="49" cy="73" r="9" fill="#FDE68A" stroke="#1B2430" strokeWidth="1.5" />
        <path d="M41 68 l2 -6 4 4 M57 68 l-2 -6 -4 4" fill="#FDE68A" stroke="#1B2430" strokeWidth="1.4" strokeLinejoin="round" />
        <circle cx="46" cy="73" r="1.2" fill="#1B2430" />
        <circle cx="52" cy="73" r="1.2" fill="#1B2430" />
        <text x="49" y="99" textAnchor="middle" fill="#475569" fontSize="10" fontWeight="800" fontFamily="Fredoka, sans-serif">
          cat
        </text>
      </g>

      {/* Card 2: APPLE (SELECTED & gently pulsing) */}
      <g className="htp-card-pick">
        <rect x="94" y="47" width="74" height="63" rx="8" fill="#FEF08A" stroke="#1B2430" strokeWidth="2.4" />
        {/* Mini apple doodle preview */}
        <path d="M131 61 c-5 -4 -11 0 -10 7 c1 6 5 10 10 9 c5 1 9 -3 10 -9 c1 -7 -5 -11 -10 -7z" fill="#EF4444" stroke="#1B2430" strokeWidth="1.6" />
        <path d="M131 60 q2 -5 6 -4 q-1 5 -6 4z" fill="#22C55E" stroke="#1B2430" strokeWidth="1.2" />
        <text x="131" y="92" textAnchor="middle" fill="#1B2430" fontSize="12" fontWeight="800" fontFamily="Fredoka, sans-serif">
          APPLE
        </text>
        <rect x="109" y="96" width="44" height="10" rx="5" fill="#3BC427" stroke="#1B2430" strokeWidth="1.3" />
        <text x="131" y="103.5" textAnchor="middle" fill="#FFFFFF" fontSize="6.8" fontWeight="800" fontFamily="Nunito, sans-serif">
          PICKED!
        </text>
      </g>

      {/* Card 3: HOUSE */}
      <g transform="rotate(4 212 84)">
        <rect x="180" y="54" width="62" height="54" rx="7" fill="#FFFFFF" stroke="#20406d" strokeWidth="1.9" />
        {/* Tiny house doodle */}
        <path d="M199 74 l12 -9 12 9 z" fill="#93C5FD" stroke="#1B2430" strokeWidth="1.5" strokeLinejoin="round" />
        <rect x="202" y="74" width="18" height="12" fill="#FFFFFF" stroke="#1B2430" strokeWidth="1.5" />
        <rect x="209" y="79" width="4.5" height="7" fill="#FDBA74" />
        <text x="211" y="99" textAnchor="middle" fill="#475569" fontSize="10" fontWeight="800" fontFamily="Fredoka, sans-serif">
          house
        </text>
      </g>
    </svg>
  );
}

/* Step 3: Start Drawing (animated red apple sketch on mini white canvas + pencil + mini palette) */
function DrawAppleScene() {
  return (
    <svg viewBox="0 0 260 124" className="w-full h-auto" aria-hidden="true">
      <rect x="6" y="6" width="248" height="112" rx="10" fill="#DBEAFE" stroke="#20406d" strokeWidth="2.2" />
      {/* Mini drawing canvas */}
      <rect x="16" y="14" width="228" height="76" rx="7" fill="#FFFFFF" stroke="#20406d" strokeWidth="2.1" />
      {/* Subtle secret word tag inside corner */}
      <rect x="23" y="20" width="52" height="15" rx="4" fill="#FEF9C3" stroke="#EAB308" strokeWidth="1.2" />
      <text x="49" y="30.5" textAnchor="middle" fill="#854D0E" fontSize="8" fontWeight="800" fontFamily="Fredoka, sans-serif">
        APPLE
      </text>

      {/* Soft faint under-sketch guide + animated hand-drawn APPLE strokes */}
      <path
        d="M128 36 C110 24, 96 42, 102 62 C107 79, 121 82, 128 76 C135 82, 149 79, 154 62 C160 42, 146 24, 128 36 Z"
        fill="#FEE2E2"
        stroke="#FCA5A5"
        strokeWidth="2"
        strokeDasharray="3 3"
      />
      <path
        d="M128 36 C110 24, 96 42, 102 62 C107 79, 121 82, 128 76 C135 82, 149 79, 154 62 C160 42, 146 24, 128 36 Z"
        fill="#EF4444"
        fillOpacity="0.88"
        stroke="#B91C1C"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="htp-draw-stroke"
      />
      {/* Stem */}
      <path d="M128 35 Q128 24 134 21" fill="none" stroke="#78350F" strokeWidth="3.2" strokeLinecap="round" />
      {/* Green Leaf */}
      <path
        d="M130 30 Q141 18 150 24 Q142 35 130 30 Z"
        fill="#22C55E"
        stroke="#166534"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Playful shine highlight */}
      <path d="M111 45 Q107 52 110 59" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.85" />

      {/* Animated pencil drawing the apple */}
      <g className="htp-draw-pencil">
        <g transform="translate(154 46) rotate(36)">
          <rect x="0" y="-6" width="10" height="7" rx="2.5" fill="#F472B6" stroke="#1B2430" strokeWidth="1.7" />
          <rect x="0" y="0" width="10" height="24" fill="#FACC15" stroke="#1B2430" strokeWidth="1.7" />
          <path d="M0 24 L5 33 L10 24 Z" fill="#FDE68A" stroke="#1B2430" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M3.2 29.8 L5 33 L6.8 29.8 Z" fill="#1B2430" />
        </g>
      </g>

      {/* Mini toolbar strip below canvas */}
      <rect x="30" y="96" width="200" height="16" rx="5" fill="#FFFFFF" stroke="#20406d" strokeWidth="1.6" />
      <circle cx="44" cy="104" r="4.5" fill="#EF4444" stroke="#1B2430" strokeWidth="1.5" />
      <circle cx="57" cy="104" r="4.2" fill="#F97316" />
      <circle cx="70" cy="104" r="4.2" fill="#FACC15" />
      <circle cx="83" cy="104" r="4.2" fill="#22C55E" />
      <circle cx="96" cy="104" r="4.2" fill="#3B82F6" />
      <circle cx="109" cy="104" r="4.2" fill="#78350F" />
      <line x1="122" y1="100" x2="122" y2="108" stroke="#CBD5E1" strokeWidth="1.5" />
      {/* Mini brush / eraser / undo indicators */}
      <rect x="130" y="99.5" width="22" height="9" rx="3" fill="#2D86F7" />
      <text x="141" y="106.2" textAnchor="middle" fill="#FFFFFF" fontSize="5.8" fontWeight="800" fontFamily="Nunito, sans-serif">
        Brush
      </text>
      <rect x="157" y="99.5" width="24" height="9" rx="3" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="0.9" />
      <text x="169" y="106.2" textAnchor="middle" fill="#475569" fontSize="5.8" fontWeight="800" fontFamily="Nunito, sans-serif">
        Eraser
      </text>
      <rect x="186" y="99.5" width="18" height="9" rx="3" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="0.9" />
      <text x="195" y="106.2" textAnchor="middle" fill="#475569" fontSize="5.8" fontWeight="800" fontFamily="Nunito, sans-serif">
        Fill
      </text>
      <rect x="208" y="99.5" width="18" height="9" rx="3" fill="#FEE2E2" />
      <text x="217" y="106.2" textAnchor="middle" fill="#DC2626" fontSize="5.6" fontWeight="800" fontFamily="Nunito, sans-serif">
        Clr
      </text>
    </svg>
  );
}

/* Step 4: Guess the Word (connected mini apple canvas + hint blanks + avatars + animated chat guesses) */
function GuessChatScene() {
  return (
    <svg viewBox="0 0 260 124" className="w-full h-auto" aria-hidden="true">
      <rect x="6" y="6" width="248" height="112" rx="10" fill="#F0FDF4" stroke="#20406d" strokeWidth="2.2" />

      {/* Left: Mini canvas with revealed apple + word blanks */}
      <rect x="14" y="14" width="96" height="68" rx="6" fill="#FFFFFF" stroke="#20406d" strokeWidth="1.9" />
      <path
        d="M62 34 C50 26, 42 38, 46 51 C49 62, 58 64, 62 60 C66 64, 75 62, 78 51 C82 38, 74 26, 62 34 Z"
        fill="#EF4444"
        stroke="#B91C1C"
        strokeWidth="2.1"
      />
      <path d="M62 33 Q62 25 66 23" fill="none" stroke="#78350F" strokeWidth="2.1" strokeLinecap="round" />
      <path d="M63 29 Q71 21 76 25 Q71 32 63 29 Z" fill="#22C55E" stroke="#166534" strokeWidth="1.4" />
      <path d="M51 40 Q49 45 51 50" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
      {/* Mini drawer avatar badge on canvas corner */}
      <MiniAvatar x={26} y={72} r={9} color="#F97316" mood="wink" delay={0.2} dur={3.2} />

      {/* Hint blanks pill below mini canvas */}
      <rect x="14" y="88" width="96" height="22" rx="5" fill="#FFFFFF" stroke="#20406d" strokeWidth="1.8" />
      <text x="62" y="103" textAnchor="middle" fill="#1B2430" fontSize="11.5" fontWeight="800" fontFamily="JetBrains Mono, monospace">
        _ P P _ E
      </text>

      {/* Right: Chat panel with avatars & staggered guess bubbles */}
      <rect x="118" y="14" width="128" height="96" rx="7" fill="#FFFFFF" stroke="#20406d" strokeWidth="1.9" />
      <rect x="118" y="14" width="128" height="17" rx="5" fill="#F3F6FB" />
      <text x="128" y="25.5" fill="#475569" fontSize="7.5" fontWeight="800" fontFamily="Fredoka, sans-serif">
        CHAT &amp; GUESSES
      </text>

      {/* Guess 1: wrong guess */}
      <g className="htp-bubble-1">
        <MiniAvatar x={133} y={48} r={9.5} color="#3B82F6" mood="think" delay={0.4} />
        <rect x="146" y="38" width="92" height="21" rx="6" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1.3" />
        <text x="155" y="51.5" fill="#475569" fontSize="9.5" fontWeight="700" fontFamily="Nunito, sans-serif">
          tomato?
        </text>
      </g>

      {/* Guess 2: correct guess! */}
      <g className="htp-bubble-2">
        <MiniAvatar x={133} y={76} r={9.5} color="#22C55E" mood="excited" delay={0.8} />
        <rect x="146" y="65" width="92" height="22" rx="6" fill="#DCFCE7" stroke="#3BC427" strokeWidth="1.8" />
        <circle cx="157" cy="76" r="5.5" fill="#3BC427" />
        <path d="M154.5 76 l1.8 1.8 3.4 -3.6" fill="none" stroke="#FFFFFF" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        <text x="167" y="79.5" fill="#166534" fontSize="10" fontWeight="800" fontFamily="Fredoka, sans-serif">
          apple!
        </text>
      </g>

      {/* Mini input box */}
      <rect x="125" y="92" width="114" height="12" rx="3.5" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.2" />
      <text x="131" y="100.5" fill="#94A3B8" fontSize="6.5" fontWeight="700" fontFamily="Nunito, sans-serif">
        Type your guess...
      </text>
    </svg>
  );
}

/* Step 5: Earn Points (matches real formula: fast guess +450, 2nd +310, drawer +380) */
function EarnPointsScene() {
  return (
    <svg viewBox="0 0 260 124" className="w-full h-auto" aria-hidden="true">
      <rect x="6" y="6" width="248" height="112" rx="10" fill="#FDF2F8" stroke="#20406d" strokeWidth="2.2" />
      {/* Mini scoreboard card */}
      <rect x="14" y="14" width="232" height="96" rx="7" fill="#FFFFFF" stroke="#20406d" strokeWidth="1.9" />
      <rect x="14" y="14" width="232" height="18" rx="5" fill="#F3F6FB" />
      <text x="26" y="26" fill="#334155" fontSize="8" fontWeight="800" fontFamily="Fredoka, sans-serif">
        FASTER GUESS = MORE POINTS!
      </text>

      {/* Row 1: 1st fast guesser */}
      <MiniAvatar x={33} y={48} r={10.5} color="#22C55E" mood="excited" delay={0.1} />
      <text x="50" y="45" fill="#1B2430" fontSize="8.5" fontWeight="800" fontFamily="Nunito, sans-serif">
        1st fast guess
      </text>
      <rect x="50" y="49" width="142" height="8" rx="4" fill="#E2E8F0" />
      <rect x="50" y="49" width="142" height="8" rx="4" fill="#3BC427" className="htp-score-bar" />
      <text x="236" y="53" textAnchor="end" fill="#166534" fontSize="11.5" fontWeight="800" fontFamily="JetBrains Mono, monospace">
        +450
      </text>

      {/* Row 2: Drawer bonus */}
      <MiniAvatar x={33} y={73} r={10.5} color="#F97316" mood="wink" delay={0.45} />
      <text x="50" y="70" fill="#1B2430" fontSize="8.5" fontWeight="800" fontFamily="Nunito, sans-serif">
        Drawer bonus
      </text>
      <rect x="50" y="74" width="142" height="8" rx="4" fill="#E2E8F0" />
      <rect x="50" y="74" width="118" height="8" rx="4" fill="#F59E0B" className="htp-score-bar" />
      <text x="236" y="78" textAnchor="end" fill="#B45309" fontSize="11.5" fontWeight="800" fontFamily="JetBrains Mono, monospace">
        +380
      </text>

      {/* Row 3: 2nd guesser */}
      <MiniAvatar x={33} y={97} r={10.5} color="#3B82F6" mood="happy" delay={0.8} />
      <text x="50" y="94" fill="#1B2430" fontSize="8.5" fontWeight="800" fontFamily="Nunito, sans-serif">
        2nd guess
      </text>
      <rect x="50" y="98" width="142" height="8" rx="4" fill="#E2E8F0" />
      <rect x="50" y="98" width="96" height="8" rx="4" fill="#2D86F7" className="htp-score-bar" />
      <text x="236" y="102" textAnchor="end" fill="#1D4ED8" fontSize="11.5" fontWeight="800" fontFamily="JetBrains Mono, monospace">
        +310
      </text>
    </svg>
  );
}

/* Step 6: Complete the Round (word reveal -> next turn -> podium winner) */
function RoundEndScene() {
  return (
    <svg viewBox="0 0 260 124" className="w-full h-auto" aria-hidden="true">
      <rect x="6" y="6" width="248" height="112" rx="10" fill="#FFFBEB" stroke="#20406d" strokeWidth="2.2" />

      {/* Left: Round complete word reveal + next turn transition */}
      <rect x="14" y="16" width="106" height="44" rx="7" fill="#FFFFFF" stroke="#20406d" strokeWidth="1.9" />
      <text x="67" y="30" textAnchor="middle" fill="#64748B" fontSize="7" fontWeight="800" fontFamily="Nunito, sans-serif">
        THE WORD WAS
      </text>
      <rect x="33" y="35" width="68" height="18" rx="5" fill="#FEF08A" stroke="#1B2430" strokeWidth="1.5" />
      <text x="67" y="47.5" textAnchor="middle" fill="#1B2430" fontSize="10" fontWeight="800" fontFamily="Fredoka, sans-serif">
        APPLE
      </text>

      {/* Next turn badge */}
      <rect x="14" y="69" width="106" height="39" rx="7" fill="#EFF6FF" stroke="#2D86F7" strokeWidth="1.8" />
      <MiniAvatar x={37} y={88} r={11} color="#3B82F6" mood="happy" delay={0.3} />
      <text x="82" y="85" textAnchor="middle" fill="#1E40AF" fontSize="8.5" fontWeight="800" fontFamily="Fredoka, sans-serif">
        Next turn!
      </text>
      <text x="82" y="96.5" textAnchor="middle" fill="#64748B" fontSize="7.2" fontWeight="700" fontFamily="Nunito, sans-serif">
        Round 2 of 3
      </text>

      {/* Connecting transition arrow */}
      <path d="M124 62 H138" fill="none" stroke="#F97316" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M133 56 L140 62 L133 68" fill="none" stroke="#F97316" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />

      {/* Right: Final Winner Podium */}
      <rect x="144" y="16" width="102" height="92" rx="7" fill="#FFFFFF" stroke="#20406d" strokeWidth="1.9" />
      {/* Tiny stars */}
      <path d="M162 28l1.6 3.3 3.6.4-2.6 2.4.7 3.6-3.3-1.8-3.3 1.8.7-3.6-2.6-2.4 3.6-.4z" fill="#FACC15" stroke="#1B2430" strokeWidth="0.9" />
      <path d="M228 28l1.6 3.3 3.6.4-2.6 2.4.7 3.6-3.3-1.8-3.3 1.8.7-3.6-2.6-2.4 3.6-.4z" fill="#FACC15" stroke="#1B2430" strokeWidth="0.9" />
      {/* 2nd place */}
      <MiniAvatar x={165} y={64} r={8.5} color="#F97316" mood="happy" delay={0.5} />
      <rect x="152" y="76" width="26" height="24" rx="2" fill="#CBD5E1" stroke="#1B2430" strokeWidth="1.5" />
      <text x="165" y="92" textAnchor="middle" fill="#1B2430" fontSize="9.5" fontWeight="800" fontFamily="Fredoka, sans-serif">
        2
      </text>
      {/* 1st place winner */}
      <MiniAvatar x={195} y={48} r={10.5} color="#22C55E" mood="excited" delay={0.1} dur={2.4} />
      <rect x="181" y="62" width="28" height="38" rx="2" fill="#FACC15" stroke="#1B2430" strokeWidth="1.6" />
      <text x="195" y="85" textAnchor="middle" fill="#1B2430" fontSize="11.5" fontWeight="800" fontFamily="Fredoka, sans-serif">
        1
      </text>
      {/* 3rd place */}
      <MiniAvatar x={225} y={70} r={8} color="#3B82F6" mood="wink" delay={0.8} />
      <rect x="212" y="82" width="26" height="18" rx="2" fill="#F59E0B" stroke="#1B2430" strokeWidth="1.5" />
      <text x="225" y="94.5" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="800" fontFamily="Fredoka, sans-serif">
        3
      </text>
    </svg>
  );
}

const STEPS = [
  {
    step: 1,
    title: 'Enter or Join a Game',
    badgeBg: '#2D86F7',
    badgeText: '#FFFFFF',
    cardClass: 'border-[#BFDBFE] bg-[#F8FBFF]',
    description:
      'Pick a nickname and cartoon avatar, then click Play!, create a private room, or enter a friend’s code.',
    Scene: JoinRoomScene,
  },
  {
    step: 2,
    title: 'Choose a Word',
    badgeBg: '#EAB308',
    badgeText: '#1B2430',
    cardClass: 'border-[#FDE68A] bg-[#FEFDF2]',
    description:
      'When it’s your turn to draw, pick one of the secret word choices before the 15-second timer runs out.',
    Scene: ChooseWordScene,
  },
  {
    step: 3,
    title: 'Start Drawing',
    badgeBg: '#2563EB',
    badgeText: '#FFFFFF',
    cardClass: 'border-[#93C5FD] bg-[#F5F9FF]',
    description:
      'Sketch the word live on the shared canvas using brush, colors, fill bucket, eraser, sizes, and undo.',
    Scene: DrawAppleScene,
  },
  {
    step: 4,
    title: 'Guess the Word',
    badgeBg: '#3BC427',
    badgeText: '#FFFFFF',
    cardClass: 'border-[#86EFAC] bg-[#F4FDF7]',
    description:
      'Watch the drawing and gradual letter hints, then race to type your guesses in the chat panel.',
    Scene: GuessChatScene,
  },
  {
    step: 5,
    title: 'Earn Points',
    badgeBg: '#EC4899',
    badgeText: '#FFFFFF',
    cardClass: 'border-[#FBCFE8] bg-[#FFF7FB]',
    description:
      'Faster correct guesses score more points (plus early bonuses), and drawers earn points for each winner.',
    Scene: EarnPointsScene,
  },
  {
    step: 6,
    title: 'Complete the Round',
    badgeBg: '#F97316',
    badgeText: '#FFFFFF',
    cardClass: 'border-[#FED7AA] bg-[#FFFBF2]',
    description:
      'See the revealed word and updated scores, rotate to the next drawer, and crown the winner on the podium.',
    Scene: RoundEndScene,
  },
] as const;

export function HowToPlay() {
  const [activeStep, setActiveStep] = useState(0);
  const active = STEPS[activeStep];
  const goPrevious = () => setActiveStep((current) => (current - 1 + STEPS.length) % STEPS.length);
  const goNext = () => setActiveStep((current) => (current + 1) % STEPS.length);

  return (
    <section
      aria-labelledby="how-to-play-heading"
      className="w-full sk-panel overflow-hidden shadow-[0_5px_0_rgba(18,40,74,0.18)]"
    >
      <div className="px-4 py-3 bg-[#FFF7ED] border-b border-[#FBD9BA] flex items-center gap-2.5">
        <span
          className="w-7 h-7 rounded-full bg-[#F97316] border-2 border-[#1B2430] flex items-center justify-center shrink-0 text-white"
          aria-hidden="true"
        >
          <HelpCircle className="w-4 h-4 stroke-[2.5]" />
        </span>
        <h2
          id="how-to-play-heading"
          className="font-display text-xl font-bold text-[#1B2430] tracking-tight"
        >
          How to Play
        </h2>
      </div>

      <div
        className={`m-3 rounded-[7px] border ${active.cardClass} p-2 flex flex-col gap-2 min-w-0`}
        role="group"
        aria-label={`How to Play step ${activeStep + 1} of ${STEPS.length}: ${active.title}`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-5 h-5 rounded-full border border-[#1B2430]/20 font-display font-bold text-[11px] flex items-center justify-center shrink-0"
            style={{ backgroundColor: active.badgeBg, color: active.badgeText }}
          >
            {active.step}
          </span>
          <h3 className="font-display text-[13px] font-bold text-[#1B2430] leading-tight">
            {active.title}
          </h3>
        </div>

        <div className="w-full overflow-hidden rounded-[8px]">
          <active.Scene />
        </div>

        <p className="text-[12.5px] leading-snug text-[#42526A] font-medium">
          {active.description}
        </p>

        <nav className="mt-auto flex items-center justify-between gap-2" aria-label="Tutorial pages">
          <button
            type="button"
            onClick={goPrevious}
            className="h-8 w-8 rounded-[6px] border-2 border-[#C2CFE0] bg-white text-[#1B2430] inline-flex items-center justify-center hover:border-[#2D86F7] hover:bg-[#EFF6FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D86F7]"
            aria-label="Previous tutorial step"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <div className="flex items-center justify-center gap-1.5" role="tablist" aria-label="Choose tutorial step">
            {STEPS.map((step, index) => (
              <button
                key={step.step}
                type="button"
                onClick={() => setActiveStep(index)}
                className={`h-2.5 rounded-full border border-[#94A3B8] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D86F7] ${
                  index === activeStep ? 'w-5 bg-[#2D86F7]' : 'w-2.5 bg-white'
                }`}
                aria-label={`Show ${step.title}`}
                aria-selected={index === activeStep}
                role="tab"
              />
            ))}
          </div>

          <button
            type="button"
            onClick={goNext}
            className="h-8 w-8 rounded-[6px] border-2 border-[#C2CFE0] bg-white text-[#1B2430] inline-flex items-center justify-center hover:border-[#2D86F7] hover:bg-[#EFF6FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D86F7]"
            aria-label="Next tutorial step"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </nav>
      </div>
    </section>
  );
}
