// Artwork for wheels and level obstacles (crates, ramps, walls, jump pads, wrecking balls, planks).

import type { Body, CircleShape, PolygonShape } from 'planck';
import { INK, OL, boxSize } from './draw';

export function drawCrate(ctx: CanvasRenderingContext2D, b: Body): void {
  const { hw, hh } = boxSize(b.getFixtureList()!);
  ctx.fillStyle = '#d39a52'; ctx.strokeStyle = INK; ctx.lineWidth = OL;
  ctx.fillRect(-hw, -hh, hw * 2, hh * 2);
  // Planks
  ctx.strokeStyle = 'rgba(110,62,24,0.55)'; ctx.lineWidth = 0.02;
  ctx.beginPath();
  for (let y = -hh + (hh * 2) / 4; y < hh - 0.01; y += (hh * 2) / 4) { ctx.moveTo(-hw, y); ctx.lineTo(hw, y); }
  ctx.stroke();
  // Frame + brace
  const f = Math.min(hw, hh) * 0.2;
  ctx.fillStyle = '#b07a3a';
  ctx.fillRect(-hw, -hh, hw * 2, f); ctx.fillRect(-hw, hh - f, hw * 2, f);
  ctx.fillRect(-hw, -hh, f, hh * 2); ctx.fillRect(hw - f, -hh, f, hh * 2);
  ctx.save();
  ctx.beginPath(); ctx.rect(-hw + f, -hh + f, hw * 2 - f * 2, hh * 2 - f * 2); ctx.clip();
  ctx.strokeStyle = '#b07a3a'; ctx.lineWidth = f * 1.1; ctx.lineCap = 'butt';
  ctx.beginPath(); ctx.moveTo(-hw, -hh); ctx.lineTo(hw, hh); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = OL * 0.6;
  ctx.strokeRect(-hw + f, -hh + f, hw * 2 - f * 2, hh * 2 - f * 2);
  ctx.lineWidth = OL;
  ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
}

export function drawStatic(ctx: CanvasRenderingContext2D, b: Body, part?: string): void {
  const f = b.getFixtureList()!;
  const poly = f.getShape() as PolygonShape;
  const verts = poly.m_vertices.slice(0, poly.m_count);
  const path = () => { ctx.beginPath(); verts.forEach((v, i) => (i ? ctx.lineTo(v.x, v.y) : ctx.moveTo(v.x, v.y))); ctx.closePath(); };
  if (part === 'block') {
    const { hw, hh } = boxSize(f);
    ctx.fillStyle = '#b8644a';
    ctx.fillRect(-hw, -hh, hw * 2, hh * 2);
    ctx.save();
    ctx.beginPath(); ctx.rect(-hw, -hh, hw * 2, hh * 2); ctx.clip();
    ctx.strokeStyle = '#e6d3b8'; ctx.lineWidth = 0.035;
    ctx.beginPath();
    const bh = 0.2, bw = 0.42;
    for (let row = 0, y = -hh; y < hh; y += bh, row++) {
      ctx.moveTo(-hw, y); ctx.lineTo(hw, y);
      for (let x = -hw + (row % 2 ? bw / 2 : 0); x < hw; x += bw) { ctx.moveTo(x, y); ctx.lineTo(x, y + bh); }
    }
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = OL;
    ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
    return;
  }
  // Ramps and pivots: concrete with a hazard-striped running surface.
  path();
  ctx.fillStyle = '#a9b2bb'; ctx.fill();
  ctx.save(); path(); ctx.clip();
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  let minY = Infinity;
  for (const v of verts) minY = Math.min(minY, v.y);
  ctx.fillRect(-50, minY, 100, 0.18);
  ctx.restore();
  if (part === 'ramp') {
    // Longest sloped edge = the running surface
    let best = 0, bi = 0;
    for (let i = 0; i < verts.length; i++) {
      const a = verts[i], c = verts[(i + 1) % verts.length];
      const len = Math.hypot(c.x - a.x, c.y - a.y);
      if (Math.abs(c.y - a.y) > 0.05 && Math.abs(c.x - a.x) > 0.05 && len > best) { best = len; bi = i; }
    }
    const a = verts[bi], c = verts[(bi + 1) % verts.length];
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#f2c230'; ctx.lineWidth = 0.14;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke();
    ctx.strokeStyle = INK; ctx.setLineDash([0.2, 0.2]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineCap = 'round';
  }
  path();
  ctx.strokeStyle = INK; ctx.lineWidth = OL; ctx.stroke();
}

export function drawBouncer(ctx: CanvasRenderingContext2D, b: Body): void {
  const { hw, hh } = boxSize(b.getFixtureList()!);
  ctx.fillStyle = '#3a3f47'; ctx.strokeStyle = INK; ctx.lineWidth = OL;
  ctx.fillRect(-hw, -hh, hw * 2, hh * 2);
  ctx.fillStyle = '#35d08a';
  ctx.fillRect(-hw, hh - 0.09, hw * 2, 0.09);
  ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
  // Up arrows
  ctx.fillStyle = '#ffffff';
  for (let x = -hw + 0.45; x < hw - 0.2; x += 0.7) {
    ctx.beginPath(); ctx.moveTo(x - 0.12, -0.06); ctx.lineTo(x, 0.06); ctx.lineTo(x + 0.12, -0.06); ctx.closePath(); ctx.fill();
  }
}

export function drawBall(ctx: CanvasRenderingContext2D, b: Body): void {
  const c = b.getFixtureList()!.getShape() as CircleShape;
  const r = c.getRadius();
  ctx.fillStyle = '#3f444c'; ctx.strokeStyle = INK; ctx.lineWidth = OL;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath(); ctx.ellipse(-r * 0.35, r * 0.35, r * 0.32, r * 0.2, 0.7, 0, Math.PI * 2); ctx.fill();
}

export function drawPlank(ctx: CanvasRenderingContext2D, b: Body): void {
  const { hw, hh } = boxSize(b.getFixtureList()!);
  ctx.fillStyle = '#c0843f'; ctx.strokeStyle = INK; ctx.lineWidth = OL;
  ctx.fillRect(-hw, -hh, hw * 2, hh * 2);
  ctx.strokeStyle = 'rgba(100,55,20,0.5)'; ctx.lineWidth = 0.015;
  ctx.beginPath(); ctx.moveTo(-hw, 0.01); ctx.lineTo(hw, -0.01); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = OL;
  ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
  ctx.fillStyle = '#6b737d';
  for (const x of [-hw + 0.15, 0, hw - 0.15]) { ctx.beginPath(); ctx.arc(x, 0, 0.035, 0, Math.PI * 2); ctx.fill(); }
}

export function drawFixtures(ctx: CanvasRenderingContext2D, b: Body, color: string): void {
  for (let f = b.getFixtureList(); f; f = f.getNext()) {
    const shape = f.getShape();
    ctx.beginPath();
    if (shape.getType() === 'circle') {
      const c = shape as CircleShape;
      ctx.arc(c.getCenter().x, c.getCenter().y, c.getRadius(), 0, Math.PI * 2);
    } else if (shape.getType() === 'polygon') {
      const poly = shape as PolygonShape;
      for (let i = 0; i < poly.m_count; i++) ctx.lineTo(poly.m_vertices[i].x, poly.m_vertices[i].y);
      ctx.closePath();
    }
    ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = OL; ctx.stroke();
  }
}
