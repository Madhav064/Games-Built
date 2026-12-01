// Layered parallax backdrop drawn in screen space: sky, sun, clouds, skyline, hills, houses, bushes.
// Everything is procedural (seeded by cell index) so it costs no download and never repeats visibly.

import type { LevelDef } from '../world/level-types';

export type Theme = LevelDef['theme'];

interface Palette {
  sky: [string, string, string];
  sun: string | null;
  sunGlow: string;
  cloud: string;
  far: string;
  farWin: string;
  hill: string;
  hillTree: string;
  house: string[];
  roof: string[];
  trunk: string;
  tree: string;
  bush: string;
  outline: string;
  haze: string;
}

const PALETTES: Record<Theme, Palette> = {
  day: {
    sky: ['#4ea9e6', '#8fd0f3', '#d8f2fb'],
    sun: '#fff3b0', sunGlow: 'rgba(255,240,170,0.35)',
    cloud: '#ffffff',
    far: '#a6c9df', farWin: '#c4dcea',
    hill: '#93c98a', hillTree: '#7cb877',
    house: ['#f3e2c7', '#e7c9a4', '#d8e4ee', '#f1d5d0', '#e2ebd3'],
    roof: ['#c0584a', '#6d7fa3', '#8a6a55', '#4f8a7a'],
    trunk: '#7a5236', tree: '#5fae5a', bush: '#4f9c4c',
    outline: '#2b2420',
    haze: 'rgba(216,242,251,0.28)',
  },
  sunset: {
    sky: ['#4c62b0', '#e98f78', '#ffd99c'],
    sun: '#ffe2a0', sunGlow: 'rgba(255,190,120,0.45)',
    cloud: '#ffd6c2',
    far: '#b98290', farWin: '#e4b1a6',
    hill: '#a88a7a', hillTree: '#957a6c',
    house: ['#e8c1a8', '#d9a98f', '#c9a7b0', '#e3b99b'],
    roof: ['#8e4b4b', '#5b5778', '#73524a'],
    trunk: '#5e3f2f', tree: '#6f8a55', bush: '#5d7a48',
    outline: '#2b2025',
    haze: 'rgba(255,217,156,0.25)',
  },
  overcast: {
    sky: ['#7f97aa', '#a9bac7', '#d5dee4'],
    sun: null, sunGlow: 'rgba(255,255,255,0)',
    cloud: '#eef2f5',
    far: '#9aa9b5', farWin: '#b4c0c9',
    hill: '#8ea392', hillTree: '#7d9483',
    house: ['#c9c3b8', '#b8b3ab', '#a9b3ba'],
    roof: ['#6b5a52', '#56606b', '#7a6a5a'],
    trunk: '#5a4636', tree: '#6a8a64', bush: '#5a7a55',
    outline: '#25262a',
    haze: 'rgba(213,222,228,0.3)',
  },
};

/** Deterministic 0..1 noise for an integer cell. */
function hash(i: number, seed: number): number {
  let x = Math.imul(i ^ (seed * 374761393), 668265263) ^ 0x5bd1e995;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export interface BgCamera { x: number; y: number; scale: number }

export function drawBackground(ctx: CanvasRenderingContext2D, w: number, h: number, cam: BgCamera, theme: Theme, time: number): void {
  const p = PALETTES[theme];
  const s = cam.scale;
  // Screen y of a backdrop baseline for a layer with parallax factor f, lifted liftM metres.
  const base = (f: number, liftM: number) => h / 2 + (cam.y * f - liftM) * s;

  // Sky
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, p.sky[0]);
  g.addColorStop(0.55, p.sky[1]);
  g.addColorStop(1, p.sky[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Sun
  if (p.sun) {
    const sx = w * 0.76 - cam.x * s * 0.01;
    const sy = theme === 'sunset' ? base(0.05, 2.2) : h * 0.18;
    const r = s * (theme === 'sunset' ? 1.4 : 0.85);
    const glow = ctx.createRadialGradient(sx, sy, r * 0.6, sx, sy, r * 3.2);
    glow.addColorStop(0, p.sunGlow);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - r * 3.2, sy - r * 3.2, r * 6.4, r * 6.4);
    ctx.fillStyle = p.sun;
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
  }

  // Clouds (drift slowly on their own as well as with the camera)
  cells(w, cam.x * s * 0.05 + time * s * 0.15, s * 9, (i, x) => {
    if (hash(i, 1) < 0.35) return;
    const y = h * (0.08 + hash(i, 2) * 0.28);
    const k = s * (0.5 + hash(i, 3) * 0.5);
    cloud(ctx, x + hash(i, 4) * s * 4, y, k, p.cloud, theme === 'overcast' ? 0.85 : 0.95);
  });

  // Far skyline
  {
    const by = base(0.12, -0.4);
    const sz = 0.5;
    ctx.fillStyle = p.far;
    cells(w, cam.x * s * 0.12, s * 2.6 * sz * 1.6, (i, x) => {
      const bw = s * sz * (1.6 + hash(i, 11) * 1.6);
      const bh = s * sz * (3 + hash(i, 12) * 9);
      ctx.fillStyle = p.far;
      ctx.fillRect(x, by - bh, bw, bh + h);
      if (hash(i, 13) > 0.6) ctx.fillRect(x + bw * 0.4, by - bh - s * sz * 1.2, s * sz * 0.15, s * sz * 1.2); // antenna
      // Windows
      ctx.fillStyle = p.farWin;
      const ww = s * sz * 0.28;
      for (let wy = by - bh + ww; wy < by - ww; wy += ww * 2.2) {
        for (let wx = x + ww * 0.8; wx < x + bw - ww; wx += ww * 2) {
          if (hash(Math.floor(wx * 7 + wy * 13), 14) > 0.45) ctx.fillRect(wx, wy, ww, ww * 1.2);
        }
      }
    });
  }

  // Rolling hills with tree clumps
  {
    const by = base(0.25, 0.2);
    const off = cam.x * s * 0.25;
    const yAt = (sx: number) => {
      const u = (sx + off) / s;
      return by - s * (1.4 + Math.sin(u * 0.21) * 0.9 + Math.sin(u * 0.53 + 1.3) * 0.45);
    };
    ctx.fillStyle = p.hill;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 16; x += 16) ctx.lineTo(x, yAt(x));
    ctx.lineTo(w, h);
    ctx.fill();
    ctx.fillStyle = p.hillTree;
    cells(w, off, s * 1.3, (i, x) => {
      if (hash(i, 21) < 0.55) return;
      const r = s * (0.3 + hash(i, 22) * 0.3);
      const y = yAt(x) + r * 0.4;
      ctx.beginPath();
      ctx.arc(x, y - r * 0.6, r, 0, Math.PI * 2);
      ctx.arc(x + r * 0.7, y - r * 0.3, r * 0.75, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Suburban houses and trees
  {
    const by = base(0.4, 0.1);
    const sz = 0.5;
    const lw = Math.max(1, s * 0.022);
    ctx.lineJoin = 'round';
    cells(w, cam.x * s * 0.4, s * 4.2 * sz, (i, x) => {
      const r = hash(i, 31);
      if (r < 0.62) house(ctx, x + s * sz * 0.4, by, s * sz, i, p, lw);
      else if (r < 0.9) tree(ctx, x + s * sz * 1.8, by, s * sz * (0.9 + hash(i, 32) * 0.4), p, lw);
    });
    // Ground strip the houses stand on, then a light haze to push the layer back.
    ctx.fillStyle = p.hillTree;
    ctx.fillRect(0, by, w, h);
    ctx.fillStyle = p.haze;
    ctx.fillRect(0, 0, w, h);
  }

  // Near bushes
  {
    const by = base(0.7, 0.05);
    ctx.fillStyle = p.bush;
    cells(w, cam.x * s * 0.7, s * 1.8, (i, x) => {
      if (hash(i, 41) < 0.5) return;
      const r = s * (0.35 + hash(i, 42) * 0.35);
      ctx.beginPath();
      ctx.arc(x, by, r, Math.PI, 0);
      ctx.arc(x + r * 0.9, by, r * 0.75, Math.PI, 0);
      ctx.arc(x - r * 0.8, by, r * 0.6, Math.PI, 0);
      ctx.fill();
    });
    ctx.fillRect(0, by - 1, w, h);
  }
}

/** Calls fn for every repeating cell visible on screen; x is the cell's left edge in screen px. */
function cells(w: number, offset: number, cell: number, fn: (i: number, x: number) => void): void {
  const margin = cell * 2;
  const first = Math.floor((offset - margin) / cell);
  const last = Math.ceil((offset + w + margin) / cell);
  for (let i = first; i <= last; i++) fn(i, i * cell - offset);
}

function cloud(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, color: string, alpha: number): void {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, k * 0.9, Math.PI, 0);
  ctx.arc(x + k * 1.1, y - k * 0.3, k * 1.2, Math.PI, 0);
  ctx.arc(x + k * 2.3, y, k * 0.85, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(x - k * 0.9, y - 1, k * 4.05, k * 0.25);
  ctx.globalAlpha = 1;
}

function house(ctx: CanvasRenderingContext2D, x: number, by: number, u: number, i: number, p: Palette, lw: number): void {
  const wide = 2.2 + hash(i, 33) * 1.2;
  const tall = 1.5 + hash(i, 34) * 0.9;
  const bw = u * wide, bh = u * tall;
  ctx.lineWidth = lw;
  ctx.strokeStyle = p.outline;
  // Body
  ctx.fillStyle = p.house[Math.floor(hash(i, 35) * p.house.length)];
  ctx.fillRect(x, by - bh, bw, bh);
  ctx.strokeRect(x, by - bh, bw, bh);
  // Roof
  ctx.fillStyle = p.roof[Math.floor(hash(i, 36) * p.roof.length)];
  ctx.beginPath();
  ctx.moveTo(x - u * 0.2, by - bh);
  ctx.lineTo(x + bw / 2, by - bh - u * (0.9 + hash(i, 37) * 0.4));
  ctx.lineTo(x + bw + u * 0.2, by - bh);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Door + windows
  ctx.fillStyle = 'rgba(70,50,40,0.85)';
  const door = hash(i, 38) > 0.5;
  const dx = door ? x + bw * 0.18 : x + bw * 0.65;
  ctx.fillRect(dx, by - u * 0.85, u * 0.38, u * 0.85);
  ctx.fillStyle = '#cfe8f5';
  const wy = by - bh + u * 0.35;
  const wxs = door ? [x + bw * 0.5, x + bw * 0.75] : [x + bw * 0.12, x + bw * 0.38];
  for (const wx of wxs) {
    ctx.fillRect(wx, wy, u * 0.4, u * 0.4);
    ctx.strokeRect(wx, wy, u * 0.4, u * 0.4);
  }
}

function tree(ctx: CanvasRenderingContext2D, x: number, by: number, u: number, p: Palette, lw: number): void {
  ctx.lineWidth = lw;
  ctx.strokeStyle = p.outline;
  ctx.fillStyle = p.trunk;
  ctx.fillRect(x - u * 0.1, by - u * 1.2, u * 0.2, u * 1.2);
  ctx.strokeRect(x - u * 0.1, by - u * 1.2, u * 0.2, u * 1.2);
  ctx.fillStyle = p.tree;
  ctx.beginPath();
  ctx.arc(x, by - u * 1.9, u * 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}
