// Cartoon particles: poof clouds when a limb pops, stars on a big hit, dust on landings.

import type { V } from '../core/types';
import { starPath } from './draw';

interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; max: number; size: number;
  kind: 'poof' | 'star' | 'dust' | 'spark';
  spin: number;
}

export class Fx {
  private ps: Particle[] = [];

  poof(at: V): void {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const s = 1.2 + Math.random() * 1.5;
      this.add(at, Math.cos(a) * s, Math.sin(a) * s, 0.55 + Math.random() * 0.3, 0.18 + Math.random() * 0.12, 'poof');
    }
    this.stars(at, 5);
  }

  stars(at: V, n: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 2 + Math.random() * 3;
      this.add(at, Math.cos(a) * s, Math.sin(a) * s + 2, 0.8, 0.14 + Math.random() * 0.08, 'star');
    }
  }

  /** Comic impact burst: white streaks flying out from a hit. */
  impact(at: V): void {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.random() * 0.3;
      const s = 5 + Math.random() * 4;
      this.add(at, Math.cos(a) * s, Math.sin(a) * s, 0.28, 0.1 + Math.random() * 0.08, 'spark');
    }
  }

  dust(at: V): void {
    for (let i = 0; i < 4; i++) {
      this.add(at, (Math.random() - 0.5) * 2, Math.random() * 1, 0.5, 0.12 + Math.random() * 0.1, 'dust');
    }
  }

  clear(): void { this.ps = []; }

  update(dt: number): void {
    for (const p of this.ps) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'star') p.vy -= 9 * dt;
      else if (p.kind === 'spark') { p.vx *= 1 - 6 * dt; p.vy *= 1 - 6 * dt; }
      else { p.vx *= 1 - 3 * dt; p.vy *= 1 - 3 * dt; }
      p.spin += dt * 6;
    }
    this.ps = this.ps.filter((p) => p.life > 0);
  }

  /** Draws in world space (the context is already set up with the camera transform). */
  draw(ctx: CanvasRenderingContext2D): void {
    for (const p of this.ps) {
      const t = p.life / p.max;
      ctx.globalAlpha = Math.min(1, t * 1.6);
      if (p.kind === 'spark') {
        const len = Math.hypot(p.vx, p.vy) || 1;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.05;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - (p.vx / len) * p.size * 2.5, p.y - (p.vy / len) * p.size * 2.5);
        ctx.stroke();
      } else if (p.kind === 'star') {
        ctx.fillStyle = '#ffd23f';
        ctx.strokeStyle = '#221c19';
        ctx.lineWidth = 0.02;
        starPath(ctx, p.x, p.y, p.size, p.spin);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = p.kind === 'poof' ? '#ffffff' : '#c9b48a';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.6 - t * 0.6), 0, Math.PI * 2);
        ctx.fill();
        if (p.kind === 'poof') { ctx.strokeStyle = 'rgba(34,28,25,0.5)'; ctx.lineWidth = 0.02; ctx.stroke(); }
      }
    }
    ctx.globalAlpha = 1;
  }

  private add(at: V, vx: number, vy: number, life: number, size: number, kind: Particle['kind']): void {
    this.ps.push({ x: at.x, y: at.y, vx, vy, life, max: life, size, kind, spin: Math.random() * 6 });
  }
}
