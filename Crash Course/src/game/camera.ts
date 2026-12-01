// Camera rig: follows the rider with a little look-ahead, punches in on a cracked bone, shakes on big hits.

import type { V } from '../core/types';
import type { Camera } from '../render/renderer';
import type { XrayView } from '../render/xray-art';
import type { Run } from './run';

export class CameraRig {
  readonly cam: Camera = { x: 0, y: 0, scale: 50 };
  readonly shake: V = { x: 0, y: 0 };
  shakeEnabled = true;
  /** Extra offset (metres) so the action sits beside the menu instead of under it. */
  readonly bias: V = { x: 0, y: 0 };
  private shakeAmp = 0;

  snapTo(run: Run, scale: number): void {
    const p = run.rider.torso.getPosition();
    this.cam.x = p.x + 1.2 + this.bias.x;
    this.cam.y = p.y + 0.9 + this.bias.y;
    this.cam.scale = scale;
    this.shakeAmp = 0;
  }

  kick(strength: number): void {
    if (this.shakeEnabled) this.shakeAmp = Math.max(this.shakeAmp, strength);
  }

  update(dt: number, run: Run, baseScale: number, xray: XrayView | null, xrayPart: string | undefined): void {
    const cam = this.cam;
    const target = run.rider.torso.getPosition();
    if (xray) {
      // Punch in on the cracked bone.
      const part = xrayPart ? run.rider.parts.get(xrayPart) : undefined;
      const f = part ? part.getPosition() : target;
      const k = 1 - Math.exp(-14 * dt);
      cam.scale += (baseScale * (1 + 1.0 * xray.env) - cam.scale) * k;
      cam.x += (f.x - cam.x) * k;
      cam.y += (f.y - cam.y) * k;
    } else {
      const v = run.rider.torso.getLinearVelocity();
      const k = 1 - Math.exp(-5 * dt);
      cam.scale += (baseScale - cam.scale) * (1 - Math.exp(-6 * dt));
      cam.x += (target.x + Math.max(-1.5, Math.min(3, v.x * 0.3)) + 1.2 + this.bias.x - cam.x) * k;
      cam.y += (target.y + 0.9 + this.bias.y - cam.y) * k;
    }
    this.shakeAmp *= Math.exp(-7 * dt);
    this.shake.x = (Math.random() - 0.5) * this.shakeAmp;
    this.shake.y = (Math.random() - 0.5) * this.shakeAmp;
  }
}
