// X-ray flash: darkens the scene, shows the rider's skeleton glowing, cracked bones in red,
// and a big "CRACK!" caption naming the bone.

import type { Body, CircleShape, PolygonShape } from 'planck';
import type { Tag } from '../core/types';
import { BONE_NAMES, type Rider } from '../entities/rider';
import { easeOutBack, roundRect } from './draw';

export interface XrayView {
  /** 0..1 overlay strength. */
  env: number;
  /** 0..1 white flash at the very start. */
  flash: number;
  /** Seconds since the flash began (real time). */
  t: number;
  /** Bones cracked in this flash. */
  parts: string[];
  /** Reduced-flash mode: no strobing. */
  calm: boolean;
}

export function drawXray(ctx: CanvasRenderingContext2D, bodies: Body[], rider: Rider, x: XrayView, screen: { w: number; h: number; dpr: number }, setWorld: () => void): void {
  const { w, h, dpr } = screen;
  const e = x.env;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = `rgba(4,16,36,${0.86 * e})`;
  ctx.fillRect(0, 0, w, h);
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.7);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, `rgba(0,0,0,${0.55 * e})`);
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);

  setWorld();
  // Ghost of the vehicle and the rider's flesh
  ctx.globalAlpha = e;
  for (const b of bodies) {
    const t = b.getUserData() as Tag;
    if (t.kind !== 'chassis' && t.kind !== 'wheel' && t.kind !== 'rider') continue;
    const p = b.getPosition();
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(b.getAngle());
    if (t.kind === 'rider') flesh(ctx, t.part ?? '', rider);
    else ghost(ctx, b);
    ctx.restore();
  }
  // Bones, glowing; the cracked ones in red.
  ctx.shadowColor = 'rgba(150,215,255,0.9)';
  ctx.shadowBlur = 10 * e;
  for (const b of bodies) {
    const t = b.getUserData() as Tag;
    if (t.kind !== 'rider') continue;
    const p = b.getPosition();
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(b.getAngle());
    bone(ctx, t.part ?? '', rider, x);
    ctx.restore();
  }
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Scanlines
  ctx.fillStyle = `rgba(150,220,255,${0.05 * e})`;
  for (let y = (x.t * 60) % 4; y < h; y += 4) ctx.fillRect(0, y, w, 1);
  // Title
  const pop = Math.min(1, x.t / 0.12);
  const size = Math.min(w, h) * 0.085 * (0.6 + 0.4 * easeOutBack(pop));
  ctx.save();
  ctx.globalAlpha = e;
  ctx.translate(w / 2, h * 0.84);
  ctx.rotate(-0.06);
  ctx.font = `900 ${size}px system-ui, 'Segoe UI', sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.16;
  ctx.strokeStyle = '#1a0f0f';
  ctx.strokeText('CRACK!', 0, 0);
  ctx.fillStyle = '#ff4a3d';
  ctx.fillText('CRACK!', 0, 0);
  ctx.rotate(0.06);
  const sub = x.parts.map((p) => BONE_NAMES[p] ?? p).join(' + ');
  ctx.font = `800 ${size * 0.34}px system-ui, 'Segoe UI', sans-serif`;
  ctx.lineWidth = size * 0.08;
  ctx.strokeText(sub, 0, size * 0.72);
  ctx.fillStyle = '#e9f6ff';
  ctx.fillText(sub, 0, size * 0.72);
  ctx.restore();
  // Camera flash
  if (x.flash > 0) {
    ctx.fillStyle = `rgba(235,248,255,${x.flash})`;
    ctx.fillRect(0, 0, w, h);
  }
}

function flesh(ctx: CanvasRenderingContext2D, part: string, rider: Rider): void {
  const geo = rider.geo.get(part);
  if (!geo) return;
  ctx.strokeStyle = 'rgba(110,190,255,0.22)';
  ctx.fillStyle = 'rgba(110,190,255,0.22)';
  if (part === 'head') {
    ctx.beginPath(); ctx.arc(0, 0, geo.half, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(160,220,255,0.55)'; ctx.lineWidth = 0.015; ctx.stroke();
    return;
  }
  const a = -geo.len / 2, b = geo.len / 2;
  ctx.lineWidth = geo.half * 2;
  ctx.beginPath(); ctx.moveTo(a, 0); ctx.lineTo(b, 0); ctx.stroke();
  ctx.strokeStyle = 'rgba(160,220,255,0.45)'; ctx.lineWidth = 0.012;
  ctx.beginPath();
  ctx.arc(a, 0, geo.half, Math.PI / 2, Math.PI * 1.5); ctx.lineTo(b, -geo.half);
  ctx.arc(b, 0, geo.half, -Math.PI / 2, Math.PI / 2); ctx.closePath();
  ctx.stroke();
}

function ghost(ctx: CanvasRenderingContext2D, b: Body): void {
  ctx.strokeStyle = 'rgba(140,210,255,0.35)';
  ctx.lineWidth = 0.025;
  for (let f = b.getFixtureList(); f; f = f.getNext()) {
    const shape = f.getShape();
    ctx.beginPath();
    if (shape.getType() === 'circle') {
      const c = shape as CircleShape;
      ctx.arc(c.getCenter().x, c.getCenter().y, c.getRadius(), 0, Math.PI * 2);
    } else {
      const poly = shape as PolygonShape;
      for (let i = 0; i < poly.m_count; i++) ctx.lineTo(poly.m_vertices[i].x, poly.m_vertices[i].y);
      ctx.closePath();
    }
    ctx.stroke();
  }
}
