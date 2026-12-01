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

/** A filled, outlined polygon. */
export function shape(ctx: CanvasRenderingContext2D, pts: [number, number][], fill: string, lw = OL): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (lw > 0) { ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke(); }
}

/** Mixes two #rrggbb colours: t = 0 gives a, 1 gives b. */
export function mix(a: string, b: string, t: number): string {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  const c = [0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** Path of a capsule along local x from a to b. */
export function capsulePath(ctx: CanvasRenderingContext2D, a: number, b: number, r: number): void {
  ctx.beginPath();
  ctx.arc(a, 0, r, Math.PI / 2, Math.PI * 1.5);
  ctx.arc(b, 0, r, -Math.PI / 2, Math.PI / 2);
  ctx.closePath();
}

/**
 * Cel shading lit from the sky: darkens the side of a capsule facing the ground and adds a soft
 * highlight on the side facing up. `angle` is the body's world angle, so light stays put as it tumbles.
 */
export function shadeCapsule(ctx: CanvasRenderingContext2D, a: number, b: number, r: number, angle: number): void {
  const c = -Math.cos(angle);
  const side = c >= 0 ? 1 : -1; // local y side facing the ground
  const k = Math.min(1, Math.abs(c) * 2.5);
  if (k < 0.05) return;
  ctx.save();
  capsulePath(ctx, a, b, r);
  ctx.clip();
  ctx.fillStyle = `rgba(50,25,15,${0.2 * k})`;
  ctx.fillRect(a - r, side > 0 ? r * 0.2 : -r - 0.01, b - a + 2 * r, r * 0.8 + 0.01);
  ctx.strokeStyle = `rgba(255,255,255,${0.28 * k})`;
  ctx.lineWidth = r * 0.28;
  ctx.beginPath(); ctx.moveTo(a, -side * r * 0.5); ctx.lineTo(b, -side * r * 0.5); ctx.stroke();
  ctx.restore();
}

/** A thin shine line along a polyline (on chrome, plastic, paint). */
export function glint(ctx: CanvasRenderingContext2D, pts: [number, number][], w = 0.018, alpha = 0.55): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = `rgba(255,255,255,${alpha})`; ctx.lineWidth = w; ctx.stroke();
}
