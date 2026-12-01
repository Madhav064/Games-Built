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

}
