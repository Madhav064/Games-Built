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

function bone(ctx: CanvasRenderingContext2D, part: string, rider: Rider, x: XrayView): void {
  const geo = rider.geo.get(part);
  const bone = rider.bones.get(part);
  if (!geo || !bone) return;
  const fresh = x.parts.includes(part);
  const broken = bone.broken;
  const pulse = x.calm ? 1 : 0.75 + 0.25 * Math.sin(x.t * 30);
  const col = broken ? (fresh ? `rgba(255,${Math.round(70 * pulse)},${Math.round(60 * pulse)},1)` : '#ff7a6a') : '#eaf6ff';
  const edge = broken ? '#7a0d0d' : '#7fb6d9';
  if (broken) ctx.shadowColor = 'rgba(255,60,50,0.95)';
  else ctx.shadowColor = 'rgba(150,215,255,0.9)';
  ctx.fillStyle = col;
  ctx.strokeStyle = edge;
  ctx.lineWidth = 0.012;

  if (part === 'head') { skull(ctx, geo.half * 1.18, broken); return; }
  if (part === 'torso') { ribcage(ctx, geo.len, col, edge, broken, bone.crackAt); return; }

  const L = geo.len;
  const t = Math.max(0.02, geo.half * 0.36);
  const a = -L / 2 + t * 0.6, b = L / 2 - t * 0.6;
  if (!broken) {
    longBone(ctx, a, b, t, col, edge);
    return;
  }
  // Snapped in two: the far half kinks away from the crack, with a jagged red break line.
  const c = bone.crackAt * L;
  const gap = 0.015;
  longBone(ctx, a, c - gap, t, col, edge, 'start');
  ctx.save();
  ctx.translate(c, 0);
  ctx.rotate(0.32);
  ctx.translate(-c, t * 0.4);
  longBone(ctx, c + gap, b, t, col, edge, 'end');
  ctx.restore();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#ffd7d2';
  ctx.lineWidth = 0.014;
  ctx.beginPath();
  ctx.moveTo(c - 0.01, -t * 2.2);
  ctx.lineTo(c + 0.025, -t * 0.9);
  ctx.lineTo(c - 0.02, 0);
  ctx.lineTo(c + 0.03, t * 0.9);
  ctx.lineTo(c - 0.005, t * 2.2);
  ctx.stroke();
  // Little shards
  ctx.fillStyle = col;
  for (const [dx, dy, s] of [[0.03, t * 2.4, 0.018], [-0.035, -t * 2.6, 0.014], [0.05, -t * 2, 0.012]] as const) {
    ctx.beginPath(); ctx.moveTo(c + dx, dy); ctx.lineTo(c + dx + s, dy + s * 0.4); ctx.lineTo(c + dx + s * 0.2, dy + s * 1.2); ctx.closePath(); ctx.fill();
  }
}

function skull(ctx: CanvasRenderingContext2D, r: number, broken: boolean): void {
  // Cranium + jaw
  ctx.beginPath(); ctx.arc(-0.01, 0.02, r * 0.82, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  roundRect(ctx, 0.0, -r * 0.82, r * 0.72, r * 0.42, 0.03); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#0a1a30';
  ctx.beginPath(); ctx.ellipse(r * 0.42, r * 0.08, r * 0.2, r * 0.24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(r * 0.68, -r * 0.2); ctx.lineTo(r * 0.78, -r * 0.42); ctx.lineTo(r * 0.6, -r * 0.42); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#0a1a30'; ctx.lineWidth = 0.01;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) { const x = r * (0.12 + i * 0.13); ctx.moveTo(x, -r * 0.55); ctx.lineTo(x, -r * 0.75); }
  ctx.stroke();
  if (broken) {
    ctx.strokeStyle = '#ffd7d2'; ctx.lineWidth = 0.014;
    ctx.beginPath();
    ctx.moveTo(-r * 0.2, r * 0.82); ctx.lineTo(-r * 0.05, r * 0.5); ctx.lineTo(-r * 0.25, r * 0.3); ctx.lineTo(-r * 0.1, r * 0.05);
    ctx.stroke();
  }
}

function ribcage(ctx: CanvasRenderingContext2D, L: number, col: string, edge: string, broken: boolean, crackAt: number): void {
  const a = -L / 2, b = L / 2;
  // Pelvis
  ctx.beginPath(); ctx.ellipse(a + 0.04, 0, 0.07, 0.12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Spine (back side is local +y)
  ctx.fillStyle = col;
  for (let x = a + 0.1; x < b - 0.01; x += 0.05) {
    roundRect(ctx, x, 0.035, 0.038, 0.045, 0.01); ctx.fill(); ctx.stroke();
  }
  // Ribs curve from the spine round to the breastbone at the front (-y)
  ctx.strokeStyle = col;
  ctx.lineWidth = 0.022;
  const brokenRib = broken ? Math.min(4, Math.max(0, Math.floor((crackAt + 0.25) * 10))) : -1;
  for (let k = 0; k < 5; k++) {
    const x = b - 0.07 - k * 0.055;
    ctx.strokeStyle = k === brokenRib ? '#ff3b30' : col;
    ctx.beginPath();
    ctx.moveTo(x, 0.05);
    ctx.quadraticCurveTo(x + 0.06, -0.06, x - 0.02, -0.11);
    ctx.stroke();
    if (k === brokenRib) {
      ctx.save();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffd7d2'; ctx.lineWidth = 0.01;
      ctx.beginPath(); ctx.moveTo(x + 0.02, -0.01); ctx.lineTo(x + 0.05, -0.03); ctx.lineTo(x + 0.03, -0.05); ctx.lineTo(x + 0.06, -0.07); ctx.stroke();
      ctx.restore();
    }
  }
  ctx.strokeStyle = col; ctx.lineWidth = 0.026;
  ctx.beginPath(); ctx.moveTo(b - 0.06, -0.11); ctx.lineTo(b - 0.3, -0.11); ctx.stroke();
  // Collarbone
  ctx.beginPath(); ctx.moveTo(b - 0.01, 0.04); ctx.lineTo(b - 0.03, -0.1); ctx.stroke();
  void edge;
}

// ---------------- HUD: bone chart ----------------

function longBone(ctx: CanvasRenderingContext2D, a: number, b: number, t: number, col: string, edge: string, half?: 'start' | 'end'): void {
  ctx.lineCap = 'butt';
  ctx.strokeStyle = edge;
  ctx.lineWidth = t * 2 + 0.012;
  ctx.beginPath(); ctx.moveTo(a, 0); ctx.lineTo(b, 0); ctx.stroke();
  ctx.strokeStyle = col;
  ctx.lineWidth = t * 2;
  ctx.stroke();
  ctx.lineCap = 'round';
  ctx.fillStyle = col;
  ctx.strokeStyle = edge;
  ctx.lineWidth = 0.012;
  const knob = (x: number) => {
    for (const dy of [-t * 0.75, t * 0.75]) {
      ctx.beginPath(); ctx.arc(x, dy, t * 1.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.beginPath(); ctx.rect(x - t * 0.6, -t * 1.2, t * 1.2, t * 2.4); ctx.fill();
  };
  if (half !== 'end') knob(a);
  if (half !== 'start') knob(b);
}
