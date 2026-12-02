// X-ray flash director: when a bone cracks, slow time down and fade the X-ray view in and out.

import type { XrayView } from '../render/xray-art';
import { XRAY } from './tuning';

export class XrayDirector {
  /** Game speed multiplier (slow-mo during the flash, eases back to 1). */
  timeScale = 1;
  /** Dev aid: hold the flash still for screenshots. */
  frozen = false;
  reduceFlashes = false;
  private active: { t: number; parts: string[] } | null = null;

  get parts(): string[] { return this.active?.parts ?? []; }

  trigger(parts: string[]): void {
    const a = this.active;
    if (a && a.t < XRAY.duration * 0.6) {
      for (const p of parts) if (!a.parts.includes(p)) a.parts.push(p);
      a.t = Math.min(a.t, 0.15);
    } else {
      this.active = { t: 0, parts: [...parts] };
    }
  }

  reset(): void {
    this.active = null;
    this.timeScale = 1;
    this.frozen = false;
  }

  freeze(t: number): void {
    if (this.active) { this.active.t = t; this.frozen = true; }
  }

  /** Advances by real seconds and returns what the renderer should show (null = no X-ray). */
  update(dt: number): XrayView | null {
    const a = this.active;
    if (a) {
      if (!this.frozen) a.t += dt;
      this.timeScale = XRAY.slowmo;
      if (a.t >= XRAY.duration) this.active = null;
    } else {
      this.timeScale = Math.min(1, this.timeScale + dt * 2.5);
    }
    if (!this.active) return null;
    const t = this.active.t;
    const env = Math.min(1, t / 0.05) * Math.min(1, (XRAY.duration - t) / 0.25);
    const flash = this.reduceFlashes ? 0 : Math.max(0, 0.7 - t * 9);
    return { env, flash, t, parts: this.active.parts, calm: this.reduceFlashes };
  }
}
