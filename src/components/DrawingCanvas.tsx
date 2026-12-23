import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  forwardRef,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { BRUSH_SIZES, CANVAS_HEIGHT, CANVAS_WIDTH } from '../shared/constants';
import type {
  CanvasAction,
  DrawingTool,
  FillAction,
  NormalizedPoint,
  StrokeAction,
} from '../shared/types';
import {
  applyFloodFill,
  clearCanvasSurface,
  drawStrokeSegment,
  replayCanvasActions,
} from '../lib/canvas';
import { DrawingToolbar } from './DrawingToolbar';

export interface DrawingCanvasHandle {
  resetCanvas: () => void;
  applySync: (actions: CanvasAction[]) => void;
  applyRemoteStrokeStart: (stroke: StrokeAction) => void;
  applyRemoteStrokePoints: (id: string, points: NormalizedPoint[]) => void;
  applyRemoteStrokeEnd: (id: string) => void;
  applyRemoteFill: (action: FillAction) => void;
}

interface DrawingCanvasProps {
  canDraw: boolean;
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
  overlay?: React.ReactNode;
}

function makeStrokeId(): string {
  return `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export const DrawingCanvas = forwardRef<DrawingCanvasHandle, DrawingCanvasProps>(
  function DrawingCanvas(
    {
      canDraw,
      onStrokeStart,
      onStrokePoints,
      onStrokeEnd,
      onFill,
      onUndo,
      onClear,
      overlay,
    },
    ref
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const frameRef = useRef<HTMLDivElement | null>(null);
    const [canvasCssSize, setCanvasCssSize] = useState<{ width: number; height: number } | null>(
      null
    );
    const activeStrokeRef = useRef<{
      id: string;
      tool: 'brush' | 'eraser';
      color: string;
      size: number;
      lastPoint: NormalizedPoint;
      bufferedPoints: NormalizedPoint[];
      flushTimer: number | null;
    } | null>(null);
    const remoteStrokesRef = useRef<
      Map<string, { tool: 'brush' | 'eraser'; color: string; size: number; lastPoint: NormalizedPoint }>
    >(new Map());
    const localActionsRef = useRef<CanvasAction[]>([]);

    const [tool, setTool] = useState<DrawingTool>('brush');
    const [color, setColor] = useState<string>('#000000');
    const [brushSize, setBrushSize] = useState<number>(BRUSH_SIZES[1].px);

    const getCtx = useCallback((): CanvasRenderingContext2D | null => {
      return canvasRef.current?.getContext('2d', { willReadFrequently: true }) ?? null;
    }, []);

    useEffect(() => {
      const ctx = getCtx();
      if (ctx) {
        clearCanvasSurface(ctx);
      }
      return () => {
        if (activeStrokeRef.current?.flushTimer) {
          window.clearTimeout(activeStrokeRef.current.flushTimer);
        }
      };
    }, [getCtx]);

    // Keep the <canvas> DOM box locked to the exact largest 4:3 rectangle inside its frame
    // so getBoundingClientRect() always aligns 1:1 with the drawn 800x600 bitmap.
    useEffect(() => {
      const frame = frameRef.current;
      if (!frame) return;
      const ratio = CANVAS_WIDTH / CANVAS_HEIGHT;

      const updateSize = () => {
        const w = frame.clientWidth;
        const h = frame.clientHeight;
        if (w <= 0 || h <= 0) return;
        let width = w;
        let height = w / ratio;
        if (height > h) {
          height = h;
          width = h * ratio;
        }
        setCanvasCssSize({ width: Math.floor(width), height: Math.floor(height) });
      };

      updateSize();
      if (typeof ResizeObserver !== 'undefined') {
        const observer = new ResizeObserver(updateSize);
        observer.observe(frame);
        return () => observer.disconnect();
      }
      window.addEventListener('resize', updateSize);
      return () => window.removeEventListener('resize', updateSize);
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        resetCanvas() {
          localActionsRef.current = [];
          remoteStrokesRef.current.clear();
          if (activeStrokeRef.current?.flushTimer) {
            window.clearTimeout(activeStrokeRef.current.flushTimer);
          }
          activeStrokeRef.current = null;
          const ctx = getCtx();
          if (ctx) clearCanvasSurface(ctx);
        },
        applySync(actions: CanvasAction[]) {
          localActionsRef.current = actions.map((a) =>
            a.type === 'stroke' ? { ...a, points: [...a.points] } : { ...a }
          );
          remoteStrokesRef.current.clear();
          const ctx = getCtx();
          if (ctx) replayCanvasActions(ctx, localActionsRef.current);
        },
        applyRemoteStrokeStart(stroke: StrokeAction) {
          if (localActionsRef.current.some((a) => a.id === stroke.id)) return;
          localActionsRef.current.push({ ...stroke, points: [...stroke.points] });
          const first = stroke.points[0];
          if (!first) return;
          remoteStrokesRef.current.set(stroke.id, {
            tool: stroke.tool,
            color: stroke.color,
            size: stroke.size,
            lastPoint: first,
          });
          const ctx = getCtx();
          if (ctx) {
            drawStrokeSegment(ctx, stroke.tool, stroke.color, stroke.size, first, first);
          }
        },
        applyRemoteStrokePoints(id: string, points: NormalizedPoint[]) {
          const active = remoteStrokesRef.current.get(id);
          const stored = localActionsRef.current.find((a) => a.id === id);
          const ctx = getCtx();
          if (!active || !ctx) return;

          for (const pt of points) {
            drawStrokeSegment(ctx, active.tool, active.color, active.size, active.lastPoint, pt);
            active.lastPoint = pt;
            if (stored && stored.type === 'stroke') {
              stored.points.push(pt);
            }
          }
        },
        applyRemoteStrokeEnd(id: string) {
          remoteStrokesRef.current.delete(id);
        },
        applyRemoteFill(action: FillAction) {
          if (localActionsRef.current.some((a) => a.id === action.id)) return;
          localActionsRef.current.push(action);
          const ctx = getCtx();
          if (ctx) applyFloodFill(ctx, action);
        },
      }),
      [getCtx]
    );

    const flushStrokePoints = useCallback(() => {
      const current = activeStrokeRef.current;
      if (!current) return;
      if (current.flushTimer) {
        window.clearTimeout(current.flushTimer);
        current.flushTimer = null;
      }
      if (current.bufferedPoints.length > 0) {
        const batch = current.bufferedPoints.splice(0, current.bufferedPoints.length);
        onStrokePoints(current.id, batch);
      }
    }, [onStrokePoints]);

    const getNormalizedPoint = (e: ReactPointerEvent<HTMLCanvasElement>): NormalizedPoint => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = (e.clientX - rect.left) / Math.max(1, rect.width);
      const y = (e.clientY - rect.top) / Math.max(1, rect.height);
      return {
        x: Math.max(0, Math.min(1, Number(x.toFixed(4)))),
        y: Math.max(0, Math.min(1, Number(y.toFixed(4)))),
      };
    };

    const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
      if (!canDraw) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;

      const ctx = getCtx();
      if (!ctx) return;
      const point = getNormalizedPoint(e);

      if (tool === 'fill') {
        const fillAction: FillAction = {
          id: makeStrokeId(),
          type: 'fill',
          color,
          point,
        };
        localActionsRef.current.push(fillAction);
        applyFloodFill(ctx, fillAction);
        onFill(fillAction);
        return;
      }

      e.currentTarget.setPointerCapture(e.pointerId);
      const strokeId = makeStrokeId();
      const effectiveTool: 'brush' | 'eraser' = tool === 'eraser' ? 'eraser' : 'brush';
      const effectiveColor = effectiveTool === 'eraser' ? '#FFFFFF' : color;

      drawStrokeSegment(ctx, effectiveTool, effectiveColor, brushSize, point, point);

      localActionsRef.current.push({
        id: strokeId,
        type: 'stroke',
        tool: effectiveTool,
        color: effectiveColor,
        size: brushSize,
        points: [point],
      });

      activeStrokeRef.current = {
        id: strokeId,
        tool: effectiveTool,
        color: effectiveColor,
        size: brushSize,
        lastPoint: point,
        bufferedPoints: [],
        flushTimer: null,
      };

      onStrokeStart({
        id: strokeId,
        tool: effectiveTool,
        color: effectiveColor,
        size: brushSize,
        point,
      });
    };

    const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
      const current = activeStrokeRef.current;
      if (!canDraw || !current) return;

      const ctx = getCtx();
      if (!ctx) return;
      const point = getNormalizedPoint(e);

      const dx = point.x - current.lastPoint.x;
      const dy = point.y - current.lastPoint.y;
      if (dx * dx + dy * dy < 0.0000025) return;

      drawStrokeSegment(ctx, current.tool, current.color, current.size, current.lastPoint, point);
      current.lastPoint = point;

      const stored = localActionsRef.current[localActionsRef.current.length - 1];
      if (stored && stored.type === 'stroke' && stored.id === current.id) {
        stored.points.push(point);
      }

      current.bufferedPoints.push(point);
      if (current.bufferedPoints.length >= 6) {
        flushStrokePoints();
      } else if (!current.flushTimer) {
        current.flushTimer = window.setTimeout(flushStrokePoints, 24);
      }
    };

    const finishStroke = (e?: ReactPointerEvent<HTMLCanvasElement>) => {
      const current = activeStrokeRef.current;
      if (!current) return;
      if (e && e.currentTarget.hasPointerCapture(e.pointerId)) {
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
      }
      flushStrokePoints();
      onStrokeEnd(current.id);
      activeStrokeRef.current = null;
    };

    const handleDownloadPng = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `skribbl-drawing-${Date.now()}.png`;
      link.href = url;
      link.click();
    };

    useEffect(() => {
      if (!canDraw) return;
      const onKeyDown = (e: KeyboardEvent) => {
        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
          e.preventDefault();
          onUndo();
          return;
        }
        const key = e.key.toLowerCase();
        if (key === 'b') setTool('brush');
        else if (key === 'e') setTool('eraser');
        else if (key === 'g') setTool('fill');
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }, [canDraw, onUndo]);

    return (
      <div className="flex flex-col h-full min-h-0">
        {/* Prominent white drawing sheet framed cleanly against the blue doodle background */}
        <div
          ref={frameRef}
          className="relative w-full aspect-[4/3] lg:aspect-auto lg:flex-1 lg:min-h-0 bg-[#DCE7F6] border-2 border-[#20406d] rounded-[10px] overflow-hidden flex items-center justify-center shadow-[0_5px_0_rgba(18,40,74,0.24)]"
        >
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
            onPointerLeave={() => {
              if (activeStrokeRef.current) finishStroke();
            }}
            style={
              canvasCssSize
                ? { width: `${canvasCssSize.width}px`, height: `${canvasCssSize.height}px` }
                : undefined
            }
            className={`bg-white touch-none select-none shrink-0 shadow-[0_0_0_1px_rgba(32,64,109,0.18)] ${
              canvasCssSize ? '' : 'w-full h-full'
            } ${canDraw ? 'cursor-crosshair' : 'cursor-default'}`}
            aria-label="Drawing canvas"
          />

          {overlay && (
            <div className="absolute inset-0 bg-[#162844]/82 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-3 z-10 overflow-hidden">
              {overlay}
            </div>
          )}
        </div>

        {/* Classic skribbl.io toolbar strictly below the canvas when drawing */}
        {canDraw && (
          <DrawingToolbar
            tool={tool}
            color={color}
            brushSize={brushSize}
            onToolChange={setTool}
            onColorChange={setColor}
            onSizeChange={setBrushSize}
            onUndo={onUndo}
            onClear={onClear}
            onDownload={handleDownloadPng}
          />
        )}
      </div>
    );
  }
);
