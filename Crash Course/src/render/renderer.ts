// Frame renderer: backdrop, terrain, every physics body in draw order, effects, X-ray flash.
// The actual artwork lives in the *-art.ts modules and in each vehicle's content file.

import type { Body, CircleShape } from 'planck';
import type { Tag, V } from '../core/types';
import type { Run } from '../game/run';
import { drawBackground } from './background';
import type { Fx } from './fx';
import { drawBall, drawBouncer, drawCrate, drawFixtures, drawPlank, drawStatic } from './obstacle-art';
import { drawVehicleWheel } from './wheel-art';
import { drawDizzy, drawRiderPart } from './rider-art';
import { drawChain, drawFinish, drawGround } from './terrain-art';
import { drawXray, type XrayView } from './xray-art';

export interface Camera { x: number; y: number; scale: number }

export interface View {
  /** Game time, for animations tied to the run. */
  time: number;
  shake: V;
  xray: XrayView | null;
}

/** Dev aid: ?zoom=2 magnifies the camera for close-up screenshots. */
const ZOOM = Number(new URLSearchParams(location.search).get('zoom')) || 1;

export class Renderer {
  readonly ctx: CanvasRenderingContext2D;
  readonly canvas: HTMLCanvasElement;
  w = 0;
  h = 0;
  private dpr = 1;
  private maxDpr = 2;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  setQuality(q: 'high' | 'low'): void {
    this.maxDpr = q === 'high' ? 2 : 1;
    this.resize();
  }

  resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  }

  /** Pixels per metre: show ~8.5 m of height, but never less than ~12 m (landscape) / 7.5 m (portrait) of width. */
  scaleFor(): number {
    const minWidth = this.w < this.h ? 7.5 : 12;
    return Math.min(this.h / 8.5, this.w / minWidth) * ZOOM;
  }

}
