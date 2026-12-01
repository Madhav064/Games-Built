// Ground, finish arch and wrecking-ball chains.

import type { BuiltLevel } from '../world/build-level';
import type { V } from '../core/types';
import { INK, OL, rand } from './draw';
import type { Camera } from './renderer';

export function drawGround(ctx: CanvasRenderingContext2D, level: BuiltLevel, cam: Camera, viewW: number): void {
  const bottom = level.killY - 40;
  const left = cam.x - viewW / cam.scale, right = cam.x + viewW / cam.scale;
  for (const line of level.def.ground) {
    if (line[line.length - 1].x < left || line[0].x > right) continue;
    const outline = () => {
      ctx.beginPath();
      ctx.moveTo(line[0].x, bottom);
      for (const p of line) ctx.lineTo(p.x, p.y);
      ctx.lineTo(line[line.length - 1].x, bottom);
      ctx.closePath();
    };
    const surface = () => {
      ctx.beginPath();
      ctx.moveTo(line[0].x, line[0].y);
      for (const p of line) ctx.lineTo(p.x, p.y);
    };
    ctx.save();
    outline();
    ctx.fillStyle = '#5b3a26';
    ctx.fill();
    ctx.clip();
    // Soil bands follow the surface (the half below it shows through the clip).
    surface(); ctx.strokeStyle = '#6e4630'; ctx.lineWidth = 3.4; ctx.stroke();
    surface(); ctx.strokeStyle = '#87593a'; ctx.lineWidth = 1.5; ctx.stroke();
    // Pebbles
    ctx.fillStyle = 'rgba(40,24,14,0.35)';
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i];
      const n = Math.floor((b.x - a.x) * 1.4);
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n;
        const seed = Math.floor((a.x + (b.x - a.x) * u) * 10);
        const d = 0.45 + rand(seed, 1) * 2.4;
        const x = a.x + (b.x - a.x) * u + (rand(seed, 2) - 0.5) * 0.4;
        const y = a.y + (b.y - a.y) * u - d;
        ctx.beginPath();
        ctx.ellipse(x, y, 0.07 + rand(seed, 3) * 0.08, 0.05 + rand(seed, 4) * 0.04, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    surface(); ctx.strokeStyle = '#3f8a35'; ctx.lineWidth = 0.62; ctx.stroke();
    surface(); ctx.strokeStyle = '#5cb54a'; ctx.lineWidth = 0.42; ctx.stroke();
    ctx.restore();
    // Grass tufts poking above the surface, then the ink line.
    ctx.fillStyle = '#5cb54a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = OL * 0.7;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i];
      if (b.x - a.x < 0.05) continue;
      const n = Math.floor((b.x - a.x) * 2.2);
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n;
        const seed = Math.floor((a.x + (b.x - a.x) * u) * 10) + 7;
        if (rand(seed, 5) < 0.5) continue;
        const x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u;
        const hgt = 0.08 + rand(seed, 6) * 0.1;
        ctx.beginPath();
        ctx.moveTo(x - 0.08, y - 0.01);
        ctx.lineTo(x - 0.05, y + hgt);
        ctx.lineTo(x, y + 0.02);
        ctx.lineTo(x + 0.05, y + hgt * 0.8);
        ctx.lineTo(x + 0.08, y - 0.01);
        ctx.fill();
        ctx.stroke();
      }
    }
    surface();
    ctx.strokeStyle = INK;
    ctx.lineWidth = OL;
    ctx.stroke();
    // Edges of pits get an ink line too.
    outline();
    ctx.stroke();
  }
}

export function drawFinish(ctx: CanvasRenderingContext2D, level: BuiltLevel): void {
  const x = level.def.finishX;
  const y = groundY(level.def.ground, x);
  const span = 2.6, top = 3.6;
  ctx.lineWidth = OL;
  ctx.strokeStyle = INK;
  for (const px of [x, x + span]) {
    ctx.fillStyle = '#e8e8e8';
    ctx.fillRect(px - 0.07, y, 0.14, top);
    ctx.strokeRect(px - 0.07, y, 0.14, top);
  }
  const cells = 9, rows = 2, size = span / cells;
  for (let i = 0; i < cells; i++) {
    for (let j = 0; j < rows; j++) {
      ctx.fillStyle = (i + j) % 2 ? INK : '#ffffff';
      ctx.fillRect(x + i * size, y + top - (j + 1) * size, size, size);
    }
  }
  ctx.strokeRect(x, y + top - rows * size, span, rows * size);
}

export function drawChain(ctx: CanvasRenderingContext2D, a: V, b: { x: number; y: number }): void {
  ctx.lineCap = 'butt';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.09;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.strokeStyle = '#9aa3ad';
  ctx.lineWidth = 0.05;
  ctx.setLineDash([0.12, 0.06]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineCap = 'round';
  // Anchor bolt
  ctx.fillStyle = '#6b737d';
  ctx.beginPath(); ctx.arc(a.x, a.y, 0.12, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = OL; ctx.strokeStyle = INK; ctx.stroke();
}

// ---------------- bodies ----------------

export function groundY(lines: V[][], x: number): number {
  for (const line of lines) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i];
      if (x >= a.x && x <= b.x && b.x > a.x) return a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y);
    }
  }
  return 0;
}
