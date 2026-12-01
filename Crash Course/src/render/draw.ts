// Small drawing helpers shared by all art modules (world units = metres, y up).

import type { Fixture, PolygonShape } from 'planck';

/** Ink colour for outlines. */
export const INK = '#221c19';
/** Outline width in metres. */
export const OL = 0.045;

/** A filled, outlined capsule along local x from a to b. */
export function capsule(ctx: CanvasRenderingContext2D, a: number, b: number, r: number, fill: string, ink: string): void {
  ctx.lineCap = 'round';
  ctx.strokeStyle = ink;
  ctx.lineWidth = r * 2 + OL * 2;
  ctx.beginPath(); ctx.moveTo(a, 0); ctx.lineTo(b, 0); ctx.stroke();
  ctx.strokeStyle = fill;
  ctx.lineWidth = r * 2;
  ctx.stroke();
}

/** Re-draws just the outline of a capsule (after details were painted over it). */
export function outlineCapsule(ctx: CanvasRenderingContext2D, a: number, b: number, r: number, ink: string): void {
  ctx.strokeStyle = ink;
  ctx.lineWidth = OL;
  ctx.beginPath();
  ctx.arc(a, 0, r + OL / 2, Math.PI / 2, Math.PI * 1.5);
  ctx.lineTo(b, -r - OL / 2);
  ctx.arc(b, 0, r + OL / 2, -Math.PI / 2, Math.PI / 2);
  ctx.closePath();
  ctx.stroke();
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

