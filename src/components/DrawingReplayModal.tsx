import { useEffect, useMemo, useRef, useState } from 'react';
import { Film, Pause, Play, RotateCcw, X } from 'lucide-react';
import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../shared/constants';
import type { TurnReplayPayload } from '../shared/types';
import {
  applyFloodFill,
  clearCanvasSurface,
  drawFullStroke,
  drawStrokeSegment,
} from '../lib/canvas';

interface DrawingReplayModalProps {
  replay: TurnReplayPayload;
  onClose: () => void;
}

interface ReplayStep {
  actionIndex: number;
  atMs: number;
  kind: 'fill' | 'stroke_seg' | 'stroke_dot';
  fromIdx?: number;
  toIdx?: number;
}

const SPEEDS = [1, 2, 4] as const;

export function DrawingReplayModal({ replay, onClose }: DrawingReplayModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(2);
  const [playing, setPlaying] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return true;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [progress, setProgress] = useState<number>(0);

  // Build flat sequential step list preserving exact server action order
  const steps = useMemo<ReplayStep[]>(() => {
    const out: ReplayStep[] = [];
    replay.actions.forEach((action, actionIndex) => {
      const nextAt = replay.actions[actionIndex + 1]?.atMs ?? replay.durationMs;
      const span = Math.max(0, nextAt - action.atMs);
      if (action.type === 'fill') {
        out.push({ actionIndex, atMs: action.atMs, kind: 'fill' });
        return;
      }
      if (action.points.length <= 1) {
        out.push({ actionIndex, atMs: action.atMs, kind: 'stroke_dot' });
        return;
      }
      const segCount = action.points.length - 1;
      for (let i = 0; i < segCount; i++) {
        const segAt = action.atMs + (span * i) / Math.max(1, segCount);
        out.push({
          actionIndex,
          atMs: segAt,
          kind: 'stroke_seg',
          fromIdx: i,
          toIdx: i + 1,
        });
      }
    });
    return out;
  }, [replay]);

  const totalSteps = steps.length;

  const renderUpToStep = (ctx: CanvasRenderingContext2D, stepIdx: number) => {
    clearCanvasSurface(ctx);
    const limit = Math.max(0, Math.min(totalSteps, stepIdx));
    // Draw fully completed actions quickly, then partial stroke
    let i = 0;
    while (i < limit) {
      const st = steps[i];
      const action = replay.actions[st.actionIndex];
      if (!action) break;
      if (action.type === 'fill') {
        applyFloodFill(ctx, action);
        i++;
        continue;
      }
      if (st.kind === 'stroke_dot') {
        drawFullStroke(ctx, action);
        i++;
        continue;
      }
      // Consume contiguous segments for this stroke
      const segStart = i;
      while (i < limit && steps[i].actionIndex === st.actionIndex) {
        i++;
      }
      const segEnd = i - 1;
      const firstFrom = steps[segStart].fromIdx ?? 0;
      const lastTo = steps[segEnd].toIdx ?? action.points.length - 1;
      if (firstFrom === 0 && lastTo === action.points.length - 1) {
        drawFullStroke(ctx, action);
      } else {
        for (let k = firstFrom; k < lastTo; k++) {
          const from = action.points[k];
          const to = action.points[k + 1];
          if (from && to) {
            drawStrokeSegment(ctx, action.tool, action.color, action.size, from, to);
          }
        }
      }
    }
  };

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    if (progress === 0 && !playing) {
      renderUpToStep(ctx, totalSteps);
    } else {
      renderUpToStep(ctx, progress);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress, replay]);

  useEffect(() => {
    if (!playing || totalSteps === 0) return;
    if (progress >= totalSteps) {
      setPlaying(false);
      return;
    }

    const baseDelay = Math.max(8, Math.min(45, (replay.durationMs / Math.max(1, totalSteps)) / speed));
    const timer = window.setTimeout(() => {
      setProgress((prev) => {
        const stepJump = speed === 4 ? 3 : speed === 2 ? 2 : 1;
        return Math.min(totalSteps, prev + stepJump);
      });
    }, baseDelay);

    return () => window.clearTimeout(timer);
  }, [playing, progress, replay.durationMs, speed, totalSteps]);

  const handleRestart = () => {
    setProgress(0);
    setPlaying(true);
  };

  const handleTogglePlay = () => {
    if (progress >= totalSteps) {
      setProgress(0);
      setPlaying(true);
      return;
    }
    setPlaying((p) => !p);
  };

  const pct = totalSteps > 0 ? Math.round((progress / totalSteps) * 100) : 100;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Drawing time-lapse replay"
      className="fixed inset-0 z-50 bg-[#0F1E36]/80 backdrop-blur-[2px] flex items-center justify-center p-3"
    >
      <div className="w-full max-w-[680px] sk-game-card overflow-hidden flex flex-col">
        <div className="px-3.5 py-2.5 bg-[#EFF6FF] border-b-2 border-[#D2E2F8] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Film className="w-4 h-4 text-[#2D86F7] shrink-0" aria-hidden="true" />
            <h3 className="font-display text-base font-bold text-[#1B2430] truncate">
              Drawing Replay — {replay.drawerName} (Round {Math.max(1, replay.round)})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close replay"
            className="w-7 h-7 rounded-[6px] bg-white border border-[#C2CFE0] hover:bg-rose-50 hover:text-rose-700 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 bg-[#DCE7F6] flex items-center justify-center">
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            className="w-full max-w-[640px] aspect-[4/3] bg-white rounded-[6px] border-2 border-[#20406d] shadow-sm"
            aria-label="Time-lapse replay canvas"
          />
        </div>

        <div className="px-3.5 py-2.5 bg-white border-t border-[#D5DFEE] flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleTogglePlay}
            className="h-8 px-3 rounded-[6px] sk-btn-blue text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            <span>{playing ? 'Pause' : progress >= totalSteps ? 'Replay' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={handleRestart}
            aria-label="Restart replay"
            className="h-8 px-2.5 rounded-[6px] bg-[#F3F6FB] border border-[#C2CFE0] hover:bg-white text-xs font-bold text-[#1B2430] inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <input
            type="range"
            min={0}
            max={Math.max(1, totalSteps)}
            value={progress}
            onChange={(e) => {
              setPlaying(false);
              setProgress(Number(e.target.value));
            }}
            aria-label="Replay progress"
            className="flex-1 min-w-[110px] accent-[#2D86F7] cursor-pointer"
          />

          <span className="font-mono-tabular text-[11px] font-bold text-[#526074] w-9 text-right">
            {pct}%
          </span>

          <div className="inline-flex items-center rounded-[6px] border border-[#C2CFE0] overflow-hidden shrink-0">
            {SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                className={`h-7 px-2 text-[11px] font-mono-tabular font-bold cursor-pointer ${
                  speed === s
                    ? 'bg-[#2D86F7] text-white'
                    : 'bg-white text-[#475569] hover:bg-[#EFF6FF]'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
