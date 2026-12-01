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

