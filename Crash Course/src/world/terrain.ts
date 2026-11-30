// Terrain "turtle": stages draw their ground with flat / slope / hills / bumps / steps / gap moves,
// and place obstacles relative to where the turtle currently is (t.at()).

import type { V } from '../core/types';

export class Turtle {
  lines: V[][] = [];
  x: number;
  y: number;
  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    this.lines.push([{ x, y }]);
  }
  private push(): void { this.lines[this.lines.length - 1].push({ x: this.x, y: this.y }); }
  at(dx = 0): V { return { x: this.x + dx, y: this.y }; }
  flat(len: number): this { this.x += len; this.push(); return this; }
  slope(len: number, dy: number): this {
    const n = Math.max(1, Math.ceil(len / 2));
    for (let i = 0; i < n; i++) { this.x += len / n; this.y += dy / n; this.push(); }
    return this;
  }
  /** Smooth hills: n full waves of height h over len. */
  hills(len: number, n: number, h: number): this {
    const x0 = this.x, y0 = this.y, steps = Math.ceil(len / 0.8);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      this.x = x0 + len * t;
      this.y = y0 + (h / 2) * (1 - Math.cos(t * n * Math.PI * 2));
      this.push();
    }
    return this;
  }
  /** Small sharp bumps. */
  bumps(len: number, n: number, h: number): this {
    const w = len / n;
    for (let i = 0; i < n; i++) {
      this.x += w * 0.35; this.push();
      this.x += w * 0.15; this.y += h; this.push();
      this.x += w * 0.15; this.y -= h; this.push();
      this.x += w * 0.35; this.push();
    }
    return this;
  }
  stepsDown(n: number, w: number, h: number): this {
    for (let i = 0; i < n; i++) { this.y -= h; this.push(); this.x += w; this.push(); }
    return this;
  }
  /** A bottomless pit of width w. */
  gap(w: number, depth = 14): this {
    this.y -= depth; this.push();
    this.x += w;
    this.lines.push([{ x: this.x, y: this.y }]);
    this.y += depth; this.push();
    return this;
  }
}
