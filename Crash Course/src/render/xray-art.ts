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
}
