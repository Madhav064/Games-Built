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

/** Half-extents of a box fixture. */
export function boxSize(f: Fixture): { hw: number; hh: number } {
  const poly = f.getShape() as PolygonShape;
  let hw = 0, hh = 0;
  for (let i = 0; i < poly.m_count; i++) {
    hw = Math.max(hw, Math.abs(poly.m_vertices[i].x));
    hh = Math.max(hh, Math.abs(poly.m_vertices[i].y));
  }
  return { hw, hh };
}

/** Deterministic 0..1 noise for an integer. */
export function rand(i: number, seed: number): number {
  let x = Math.imul(i ^ (seed * 2654435761), 1597334677);
  x = Math.imul(x ^ (x >>> 15), 2246822519);
  return ((x ^ (x >>> 13)) >>> 0) / 4294967296;
}

export function easeOutBack(t: number): number {
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
}

export function starPath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = rot + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
}

/** A tube along the given points: dark outline with a coloured core (bars, poles, frames). */
export function tube(ctx: CanvasRenderingContext2D, pts: [number, number][], w: number, color: string): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = INK; ctx.lineWidth = w; ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = w - OL * 0.9; ctx.stroke();
}

/** A filled, outlined rounded box from its corner and size. */
export function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string, lw = OL): void {
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke();
}

