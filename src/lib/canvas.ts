import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../shared/constants';
import type { CanvasAction, FillAction, NormalizedPoint, StrokeAction } from '../shared/types';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const value =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(value, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function clearCanvasSurface(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.restore();
}

export function drawStrokeSegment(
  ctx: CanvasRenderingContext2D,
  tool: 'brush' | 'eraser',
  color: string,
  size: number,
  from: NormalizedPoint,
  to: NormalizedPoint
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size;
  ctx.strokeStyle = tool === 'eraser' ? '#FFFFFF' : color;
  ctx.fillStyle = tool === 'eraser' ? '#FFFFFF' : color;

  const x1 = from.x * CANVAS_WIDTH;
  const y1 = from.y * CANVAS_HEIGHT;
  const x2 = to.x * CANVAS_WIDTH;
  const y2 = to.y * CANVAS_HEIGHT;

  if (Math.abs(x2 - x1) < 0.01 && Math.abs(y2 - y1) < 0.01) {
    ctx.beginPath();
    ctx.arc(x1, y1, size / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawFullStroke(ctx: CanvasRenderingContext2D, stroke: StrokeAction): void {
  if (!stroke.points.length) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = stroke.size;
  const color = stroke.tool === 'eraser' ? '#FFFFFF' : stroke.color;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;

  if (stroke.points.length === 1) {
    const p = stroke.points[0];
    ctx.beginPath();
    ctx.arc(p.x * CANVAS_WIDTH, p.y * CANVAS_HEIGHT, stroke.size / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(stroke.points[0].x * CANVAS_WIDTH, stroke.points[0].y * CANVAS_HEIGHT);
  for (let i = 1; i < stroke.points.length; i++) {
    const p = stroke.points[i];
    ctx.lineTo(p.x * CANVAS_WIDTH, p.y * CANVAS_HEIGHT);
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Fast iterative scanline flood fill in canonical 960x600 canvas space.
 */
export function applyFloodFill(ctx: CanvasRenderingContext2D, action: FillAction): void {
  const startX = Math.max(0, Math.min(CANVAS_WIDTH - 1, Math.floor(action.point.x * CANVAS_WIDTH)));
  const startY = Math.max(0, Math.min(CANVAS_HEIGHT - 1, Math.floor(action.point.y * CANVAS_HEIGHT)));

  const imageData = ctx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const data = imageData.data;
  const [fillR, fillG, fillB] = hexToRgb(action.color);

  const startOffset = (startY * CANVAS_WIDTH + startX) * 4;
  const targetR = data[startOffset];
  const targetG = data[startOffset + 1];
  const targetB = data[startOffset + 2];

  // Skip if already same color
  if (
    Math.abs(targetR - fillR) <= 4 &&
    Math.abs(targetG - fillG) <= 4 &&
    Math.abs(targetB - fillB) <= 4
  ) {
    return;
  }

  const tolerance = 32;
  const matchesTarget = (offset: number): boolean =>
    Math.abs(data[offset] - targetR) <= tolerance &&
    Math.abs(data[offset + 1] - targetG) <= tolerance &&
    Math.abs(data[offset + 2] - targetB) <= tolerance;

  const setPixel = (offset: number): void => {
    data[offset] = fillR;
    data[offset + 1] = fillG;
    data[offset + 2] = fillB;
    data[offset + 3] = 255;
  };

  const stack: number[] = [startX, startY];
  const visited = new Uint8Array(CANVAS_WIDTH * CANVAS_HEIGHT);

  while (stack.length > 0) {
    const y = stack.pop()!;
    let x = stack.pop()!;
    let rowIdx = y * CANVAS_WIDTH;

    if (visited[rowIdx + x]) continue;

    while (x >= 0 && !visited[rowIdx + x] && matchesTarget((rowIdx + x) * 4)) {
      x--;
    }
    x++;

    let spanUp = false;
    let spanDown = false;

    while (x < CANVAS_WIDTH && !visited[rowIdx + x] && matchesTarget((rowIdx + x) * 4)) {
      const idx = rowIdx + x;
      visited[idx] = 1;
      setPixel(idx * 4);

      if (y > 0) {
        const upIdx = idx - CANVAS_WIDTH;
        const matchUp = !visited[upIdx] && matchesTarget(upIdx * 4);
        if (!spanUp && matchUp) {
          stack.push(x, y - 1);
          spanUp = true;
        } else if (spanUp && !matchUp) {
          spanUp = false;
        }
      }

      if (y < CANVAS_HEIGHT - 1) {
        const downIdx = idx + CANVAS_WIDTH;
        const matchDown = !visited[downIdx] && matchesTarget(downIdx * 4);
        if (!spanDown && matchDown) {
          stack.push(x, y + 1);
          spanDown = true;
        } else if (spanDown && !matchDown) {
          spanDown = false;
        }
      }

      x++;
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

export function replayCanvasActions(
  ctx: CanvasRenderingContext2D,
  actions: CanvasAction[]
): void {
  clearCanvasSurface(ctx);
  for (const action of actions) {
    if (action.type === 'stroke') {
      drawFullStroke(ctx, action);
    } else if (action.type === 'fill') {
      applyFloodFill(ctx, action);
    }
  }
}
