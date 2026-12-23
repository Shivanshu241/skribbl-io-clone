import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, Eye, Flame, Lock, MessageSquare, Send } from 'lucide-react';
import { ROOM_LIMITS } from '../shared/constants';
import type { ChatMessage, GamePhase } from '../shared/types';

interface ChatPanelProps {
  messages: ChatMessage[];
  onSend: (text: string) => void;
  phase: GamePhase;
  isDrawer: boolean;
  hasGuessed: boolean;
  currentPlayerId: string | null;
  isSpectator?: boolean;
}

export function ChatPanel({
  messages,
  onSend,
  phase,
  isDrawer,
  hasGuessed,
  isSpectator = false,
}: ChatPanelProps) {
  const [text, setText] = useState('');
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isSpectator) return;
    const cleaned = text.trim();
    if (!cleaned) return;
    onSend(cleaned);
    setText('');
  };

  const isGuessingPhase = phase === 'DRAWING';
  const isSpoilerSafeChat = !isSpectator && isGuessingPhase && (isDrawer || hasGuessed);
  const placeholder = isSpectator
    ? 'Spectating (read-only mode)'
    : isSpoilerSafeChat
      ? 'Chat with winners...'
      : isGuessingPhase
        ? 'Type your guess here...'
        : 'Type a message...';

  return (
    <section
      className="sk-game-card flex flex-col h-full overflow-hidden"
      aria-label="Chat and guesses"
    >
      {/* Compact Header Strip */}
      <div className="px-3 py-1.5 bg-[#F3F6FB] border-b border-[#D5DFEE] flex items-center justify-between gap-2 shrink-0">
        <span className="font-display text-xs font-bold uppercase tracking-wider text-[#334155] inline-flex items-center gap-1.5">
          <MessageSquare className="w-3.5 h-3.5 text-[#2D86F7]" aria-hidden="true" />
          Chat &amp; Guesses
        </span>
        {isSpectator ? (
          <span
            className="inline-flex items-center gap-1 text-[10px] font-bold text-[#1E40AF] bg-[#DBEAFE] border border-[#93C5FD] rounded-[4px] px-1.5 py-0.5 shrink-0"
            title="Spectators can watch live but cannot send messages or guesses"
          >
            <Eye className="w-2.5 h-2.5" aria-hidden="true" />
            Read-only
          </span>
        ) : (
          isSpoilerSafeChat && (
            <span
              className="inline-flex items-center gap-1 text-[10px] font-bold text-[#166534] bg-[#DCFCE7] border border-[#86EFAC] rounded-[4px] px-1.5 py-0.5 shrink-0"
              title="Only the drawer and players who guessed correctly can see these messages"
            >
              <Lock className="w-2.5 h-2.5" aria-hidden="true" />
              Private
            </span>
          )
        )}
      </div>

      {/* Alternating-row chat feed with distinct message types */}
      <div
        ref={listRef}
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        className="flex-1 overflow-y-auto ink-scroll min-h-[140px] divide-y divide-[#EEF3F9]"
      >
        {messages.length === 0 ? (
          <p className="text-xs font-semibold text-[#64748B] text-center py-8 px-4">
            Guesses and messages appear here.
          </p>
        ) : (
          messages.map((msg, idx) => {
            if (msg.kind === 'system') {
              return (
                <div
                  key={msg.id}
                  className="px-2.5 py-1.5 text-[12px] font-bold text-[#1E40AF] bg-[#EFF6FF] border-l-[3px] border-l-[#2D86F7] leading-snug"
                >
                  {msg.text}
                </div>
              );
            }

            if (msg.kind === 'guess_correct') {
              return (
                <div
                  key={msg.id}
                  className="px-2.5 py-1.5 text-[12px] font-extrabold text-[#166534] bg-[#DCFCE7] border-l-[3px] border-l-[#3BC427] leading-snug flex items-start gap-1.5"
                >
                  <Check className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#237A16] stroke-[3]" aria-hidden="true" />
                  <span>{msg.text}</span>
                </div>
              );
            }

            if (msg.kind === 'guess_close') {
              return (
                <div
                  key={msg.id}
                  className="px-2.5 py-1.5 text-[12px] font-bold text-[#9A3412] bg-[#FEF3C7] border-l-[3px] border-l-[#F59E0B] leading-snug flex items-start gap-1.5"
                >
                  <Flame className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#D97706]" aria-hidden="true" />
                  <span>{msg.text}</span>
                </div>
              );
            }

            if (msg.kind === 'guessed_chat') {
              return (
                <div
                  key={msg.id}
                  className="px-2.5 py-1.5 text-[12px] bg-[#ECFDF5] border-l-[3px] border-l-[#10B981] text-[#14532D] leading-snug break-words flex items-start gap-1.5"
                >
                  <Lock className="w-3 h-3 shrink-0 mt-0.5 text-[#16A34A]" aria-hidden="true" />
                  <span className="min-w-0">
                    <strong className="mr-1">{msg.senderName}:</strong>
                    {msg.text}
                  </span>
                </div>
              );
            }

            return (
              <div
                key={msg.id}
                className={`px-2.5 py-1.5 text-[13px] leading-snug break-words ${
                  idx % 2 === 1 ? 'bg-[#F8FAFD]' : 'bg-white'
                }`}
              >
                {msg.senderColor && (
                  <span
                    className="inline-block w-2.5 h-2.5 rounded-full border border-[#1B2430]/25 mr-1.5 align-middle -translate-y-[1px]"
                    style={{ backgroundColor: msg.senderColor }}
                    aria-hidden="true"
                  />
                )}
                <strong className="mr-1 text-[#1B2430]">
                  {msg.senderName}:
                </strong>
                <span className="text-[#1F2937] font-medium">{msg.text}</span>
              </div>
            );
          })
        )}
      </div>

      {/* Accessible Guess / Chat Input + Send */}
      <form
        onSubmit={handleSubmit}
        className="p-2 border-t border-[#D5DFEE] bg-[#F3F6FB] flex items-center gap-1.5 shrink-0"
      >
        <input
          type="text"
          value={text}
          disabled={isSpectator}
          onChange={(e) => setText(e.target.value)}
          maxLength={ROOM_LIMITS.MAX_CHAT_LENGTH}
          placeholder={placeholder}
          autoComplete="off"
          aria-label="Guess or chat input"
          className="flex-1 min-w-0 h-10 px-3 text-sm font-semibold bg-white border-2 border-[#C2CFE0] rounded-[7px] text-[#1B2430] placeholder:text-[#7A889B] placeholder:font-medium disabled:bg-[#E2E8F0]/60 disabled:text-[#64748B] focus:outline-none focus:border-[#2D86F7] focus:ring-2 focus:ring-[#2D86F7]/20 transition-colors"
        />
        <button
          type="submit"
          disabled={isSpectator || !text.trim()}
          aria-label="Send message"
          title="Send"
          className="h-10 px-3 rounded-[7px] sk-btn-blue text-xs font-bold inline-flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#164B98]"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>
    </section>
  );
}
