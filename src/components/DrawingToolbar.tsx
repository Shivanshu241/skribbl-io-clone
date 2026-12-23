import { Brush, Download, Eraser, PaintBucket, Trash2, Undo2 } from 'lucide-react';
import { BRUSH_SIZES, PALETTE_COLORS } from '../shared/constants';
import type { DrawingTool } from '../shared/types';

interface DrawingToolbarProps {
  tool: DrawingTool;
  color: string;
  brushSize: number;
  onToolChange: (tool: DrawingTool) => void;
  onColorChange: (color: string) => void;
  onSizeChange: (size: number) => void;
  onUndo: () => void;
  onClear: () => void;
  onDownload: () => void;
}

export function DrawingToolbar({
  tool,
  color,
  brushSize,
  onToolChange,
  onColorChange,
  onSizeChange,
  onUndo,
  onClear,
  onDownload,
}: DrawingToolbarProps) {
  const row1 = PALETTE_COLORS.slice(0, 11);
  const row2 = PALETTE_COLORS.slice(11, 22);
  const selectedIsWhite = tool !== 'eraser' && color.toUpperCase() === '#FFFFFF';

  const renderSwatch = (swatch: string) => {
    const active = color.toUpperCase() === swatch.toUpperCase() && tool !== 'eraser';
    return (
      <button
        key={swatch}
        type="button"
        onClick={() => {
          onColorChange(swatch);
          if (tool === 'eraser') onToolChange('brush');
        }}
        title={`Color ${swatch}`}
        aria-label={`Color ${swatch}`}
        aria-pressed={active}
        className={`relative w-[22px] h-[22px] sm:w-6 sm:h-6 rounded-[4px] shrink-0 cursor-pointer transition-transform border border-[#1B2430]/20 ${
          active
            ? 'ring-2 ring-[#1B2430] ring-offset-1 z-10 scale-105'
            : 'hover:scale-110 hover:z-10'
        }`}
        style={{ backgroundColor: swatch }}
      />
    );
  };

  return (
    <div
      className="sk-game-card mt-2 px-2 py-1.5 sm:px-2.5 flex flex-wrap items-center justify-center gap-1.5 shrink-0"
      role="toolbar"
      aria-label="Drawing tools"
    >
      {/* Active Color Preview + 2-Row 22-Swatch Palette */}
      <div className="flex items-stretch gap-1.5 max-w-full overflow-x-auto ink-scroll py-0.5 px-0.5">
        <div
          className="w-9 sm:w-10 rounded-[7px] border-2 border-[#20406d] shrink-0 flex flex-col items-center justify-center shadow-[inset_0_2px_0_rgba(255,255,255,0.28)]"
          style={{ backgroundColor: tool === 'eraser' ? '#FFFFFF' : color }}
          title={tool === 'eraser' ? 'Active tool: Eraser' : `Selected color: ${color}`}
          aria-label={tool === 'eraser' ? 'Eraser active' : `Selected color ${color}`}
        >
          {tool === 'eraser' ? (
            <Eraser className="w-4 h-4 text-[#475569]" aria-hidden="true" />
          ) : selectedIsWhite ? (
            <span className="w-2.5 h-2.5 rounded-full border border-[#94A3B8]" aria-hidden="true" />
          ) : null}
        </div>

        <div className="flex flex-col gap-[2px] shrink-0">
          <div className="flex gap-[2px]">{row1.map(renderSwatch)}</div>
          <div className="flex gap-[2px]">{row2.map(renderSwatch)}</div>
        </div>
      </div>

      {/* Tool Buttons (Brush / Eraser / Fill) */}
      <div
        className="flex items-center gap-0.5 bg-[#F3F6FB] border border-[#CFD8E6] rounded-[8px] p-1"
        role="group"
        aria-label="Tools"
      >
        <button
          type="button"
          onClick={() => onToolChange('brush')}
          title="Brush (B)"
          aria-label="Brush"
          aria-pressed={tool === 'brush'}
          className={`sk-tool-btn w-9 h-9 rounded-[6px] flex items-center justify-center cursor-pointer border ${
            tool === 'brush'
              ? 'bg-[#2D86F7] border-[#1851a3] border-b-[3px] text-white shadow-sm'
              : 'bg-white border-transparent text-[#1B2430] hover:bg-[#EFF6FF] hover:border-[#BFDBFE]'
          }`}
        >
          <Brush className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onToolChange('eraser')}
          title="Eraser (E)"
          aria-label="Eraser"
          aria-pressed={tool === 'eraser'}
          className={`sk-tool-btn w-9 h-9 rounded-[6px] flex items-center justify-center cursor-pointer border ${
            tool === 'eraser'
              ? 'bg-[#2D86F7] border-[#1851a3] border-b-[3px] text-white shadow-sm'
              : 'bg-white border-transparent text-[#1B2430] hover:bg-[#EFF6FF] hover:border-[#BFDBFE]'
          }`}
        >
          <Eraser className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onToolChange('fill')}
          title="Fill bucket (G)"
          aria-label="Fill bucket"
          aria-pressed={tool === 'fill'}
          className={`sk-tool-btn w-9 h-9 rounded-[6px] flex items-center justify-center cursor-pointer border ${
            tool === 'fill'
              ? 'bg-[#2D86F7] border-[#1851a3] border-b-[3px] text-white shadow-sm'
              : 'bg-white border-transparent text-[#1B2430] hover:bg-[#EFF6FF] hover:border-[#BFDBFE]'
          }`}
        >
          <PaintBucket className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Brush Size Selection */}
      <div
        className="flex items-center gap-0.5 bg-[#F3F6FB] border border-[#CFD8E6] rounded-[8px] p-1"
        role="group"
        aria-label="Brush size"
      >
        {BRUSH_SIZES.map((s) => {
          const active = brushSize === s.px;
          const dotSize = Math.min(22, Math.max(6, Math.round(s.px * 0.78)));
          const dotColor =
            tool === 'eraser' ? '#64748B' : color.toUpperCase() === '#FFFFFF' ? '#CBD5E1' : color;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onSizeChange(s.px)}
              title={`${s.label} (${s.px}px)`}
              aria-label={`${s.label} brush size`}
              aria-pressed={active}
              className={`sk-tool-btn w-9 h-9 rounded-[6px] flex items-center justify-center cursor-pointer border ${
                active
                  ? 'bg-[#DBEAFE] border-[#2D86F7] border-b-[3px]'
                  : 'bg-white border-transparent hover:bg-[#EFF6FF] hover:border-[#BFDBFE]'
              }`}
            >
              <span
                className="rounded-full block border border-[#1B2430]/20"
                style={{
                  width: dotSize,
                  height: dotSize,
                  backgroundColor: dotColor,
                }}
              />
            </button>
          );
        })}
      </div>

      {/* Undo / Clear / Save PNG */}
      <div
        className="flex items-center gap-0.5 bg-[#F3F6FB] border border-[#CFD8E6] rounded-[8px] p-1"
        role="group"
        aria-label="Canvas actions"
      >
        <button
          type="button"
          onClick={onUndo}
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
          className="sk-tool-btn w-9 h-9 rounded-[6px] bg-white border border-transparent text-[#1B2430] hover:bg-[#EFF6FF] hover:border-[#BFDBFE] flex items-center justify-center cursor-pointer"
        >
          <Undo2 className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onClear}
          title="Clear canvas"
          aria-label="Clear canvas"
          className="sk-tool-btn w-9 h-9 rounded-[6px] bg-white border border-transparent text-[#DC2626] hover:bg-rose-50 hover:border-rose-200 flex items-center justify-center cursor-pointer"
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onDownload}
          title="Save drawing PNG"
          aria-label="Save drawing"
          className="sk-tool-btn w-9 h-9 rounded-[6px] bg-white border border-transparent text-[#166534] hover:bg-[#DCFCE7] hover:border-[#86EFAC] flex items-center justify-center cursor-pointer"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
