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

  draw(run: Run, cam: Camera, fx: Fx, view: View): void {
    const { ctx } = this;
    const { level, rider, world } = run;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    drawBackground(ctx, this.w, this.h, cam, level.def.theme, performance.now() / 1000);

    const setWorld = () => this.worldTransform(cam, view.shake);
    setWorld();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    drawGround(ctx, level, cam, this.w);
    drawFinish(ctx, level);
    for (const r of level.ropes) drawChain(ctx, r.anchor, r.ball.getPosition());

    const bodies: Body[] = [];
    for (let b = world.getBodyList(); b; b = b.getNext()) {
      const t = b.getUserData() as Tag | null;
      if (t && t.kind !== 'ground') bodies.push(b);
    }
    bodies.sort((a, b) => (a.getUserData() as Tag).z - (b.getUserData() as Tag).z);
    for (const b of bodies) this.body(b, run, view.time);

    fx.draw(ctx);
    if (rider.knockedOut) drawDizzy(ctx, rider);
    if (view.xray) drawXray(ctx, bodies, rider, view.xray, { w: this.w, h: this.h, dpr: this.dpr }, setWorld);
  }

  private worldTransform(cam: Camera, shake: V): void {
    const s = cam.scale;
    const ox = (this.w / 2 - (cam.x + shake.x) * s) * this.dpr;
    const oy = (this.h / 2 + (cam.y + shake.y) * s) * this.dpr;
    this.ctx.setTransform(s * this.dpr, 0, 0, -s * this.dpr, ox, oy);
  }

  private body(b: Body, run: Run, time: number): void {
    const { ctx } = this;
    const t = b.getUserData() as Tag;
    const p = b.getPosition();
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(b.getAngle());
    switch (t.kind) {
      case 'rider': drawRiderPart(ctx, t.part ?? '', run.rider, time); break;
      case 'chassis': run.vehicle.def.draw(ctx, run.vehicle.wheels.map((w) => b.getLocalPoint(w.getPosition()))); break;
      case 'wheel': drawVehicleWheel(ctx, (b.getFixtureList()!.getShape() as CircleShape).getRadius(), b.getAngle(), run.vehicle.def.wheelStyle); break;
      case 'crate': drawCrate(ctx, b); break;
      case 'static': drawStatic(ctx, b, t.part); break;
      case 'bouncer': drawBouncer(ctx, b); break;
      case 'ball': drawBall(ctx, b); break;
      case 'plank': drawPlank(ctx, b); break;
      default: drawFixtures(ctx, b, t.color);
    }
    ctx.restore();
  }
}
