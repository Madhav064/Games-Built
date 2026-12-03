// Small static pictures of riders and vehicles for the shop, drawn with the same art as in-game.

import type { RiderLook } from '../content/riders';
import type { VehicleDef } from '../content/vehicles';
import { INK, OL, capsule } from './draw';
import { drawHead } from './rider-art';
import { drawVehicleWheel } from './wheel-art';

function setup(canvas: HTMLCanvasElement, metresTall: number, centreY: number): CanvasRenderingContext2D {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth || 200, h = canvas.clientHeight || 120;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d')!;
  const s = (h / metresTall) * dpr;
  ctx.setTransform(s, 0, 0, -s, (canvas.width) / 2, canvas.height / 2 + centreY * s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  return ctx;
}

export function drawVehicleThumb(canvas: HTMLCanvasElement, def: VehicleDef): void {
  // Fit the vehicle's physics outline (plus a margin for art) into the card.
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const grow = (x: number, y: number) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
  for (const b of def.boxes) { const e = Math.max(b.hw, b.hh); grow(b.c.x - e, b.c.y - e); grow(b.c.x + e, b.c.y + e); }
  for (const w of def.wheels) { grow(w.at.x - w.r, w.at.y - w.r); grow(w.at.x + w.r, w.at.y + w.r); }
  if (def.artTop !== undefined) y1 = Math.max(y1, def.artTop);
  const aspect = (canvas.clientWidth || 200) / (canvas.clientHeight || 120);
  const tall = Math.max(y1 - y0, (x1 - x0) / aspect) * 1.25;
  const ctx = setup(canvas, tall, (y0 + y1) / 2);
  ctx.translate(-(x0 + x1) / 2, 0);
  def.draw(ctx, def.wheels.map((w) => w.at));
  for (const w of def.wheels) {
    ctx.save();
    ctx.translate(w.at.x, w.at.y);
    drawVehicleWheel(ctx, w.r, 0, def.wheelStyle);
    ctx.restore();
  }
}

/** Head-and-shoulders portrait. */
export function drawRiderThumb(canvas: HTMLCanvasElement, look: RiderLook): void {
  const ctx = setup(canvas, 0.8, 0.1);
  // Shoulders, then the head sitting on them.
  ctx.save();
  ctx.translate(0, -0.36);
  capsule(ctx, -0.13, 0.13, 0.17, look.shirt, INK);
  ctx.restore();
  if (look.tie) {
    ctx.fillStyle = look.tie; ctx.strokeStyle = INK; ctx.lineWidth = OL * 0.6;
    ctx.beginPath(); ctx.moveTo(0.13, -0.18); ctx.lineTo(0.2, -0.18); ctx.lineTo(0.25, -0.52); ctx.lineTo(0.16, -0.52); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
  drawHead(ctx, 0.2, false, INK, look);
}
