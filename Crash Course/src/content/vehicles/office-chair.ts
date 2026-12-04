// Office chair: tall, light and twitchy on tiny casters. Spins easily, hates bumps.

import type { V } from '../../core/types';
import { INK, OL, glint, mix, panel, roundRect, tube } from '../../render/draw';
import { seatedPose } from './pose';
import type { VehicleDef } from './types';

const CHROME = '#c9d1d9';
const FABRIC = '#3d4656';
const FABRIC_DARK = '#2c3340';
const FABRIC_LIGHT = mix(FABRIC, '#ffffff', 0.18);
const FRAME = '#4f5763';

function draw(ctx: CanvasRenderingContext2D, hubs: V[]): void {
  // Star base: two legs seen side-on, each ending in a caster hood over its wheel.
  for (const h of hubs) {
    const sx = Math.sign(h.x);
    tube(ctx, [[sx * 0.05, -0.37], [h.x - sx * 0.02, h.y + 0.07]], 0.085, FRAME);
    glint(ctx, [[sx * 0.07, -0.355], [h.x - sx * 0.04, h.y + 0.09]], 0.012, 0.3);
    ctx.save();
    ctx.translate(h.x, h.y);
    panel(ctx, -0.07, 0.02, 0.14, 0.08, 0.04, '#353b44', OL * 0.8);
    ctx.restore();
  }
  ctx.fillStyle = '#353b44'; ctx.strokeStyle = INK; ctx.lineWidth = OL * 0.8;
  ctx.beginPath(); ctx.ellipse(0, -0.37, 0.09, 0.05, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); // hub
  // Gas lift: dark sleeve with a chrome piston on top
  panel(ctx, -0.05, -0.37, 0.1, 0.21, 0.03, '#4a515c');
  panel(ctx, -0.032, -0.18, 0.064, 0.2, 0.02, CHROME);
  glint(ctx, [[-0.012, -0.16], [-0.012, 0.0]], 0.012, 0.8);
  // Tilt mechanism and its lever
  tube(ctx, [[0.08, -0.01], [0.24, -0.06]], 0.035, FRAME);
  panel(ctx, -0.13, -0.035, 0.26, 0.07, 0.025, '#2f343c', OL * 0.8);
  // Back support bracket
  tube(ctx, [[-0.02, 0.02], [-0.3, 0.02], [-0.36, 0.22]], 0.07, FRAME);
  // Backrest: padded frame with a mesh centre
  ctx.save();
  ctx.translate(-0.37, 0.47);
  ctx.rotate(0.1);
  panel(ctx, -0.075, -0.31, 0.15, 0.64, 0.075, FABRIC);
  roundRect(ctx, -0.045, -0.25, 0.09, 0.52, 0.045);
  ctx.fillStyle = FABRIC_DARK; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.13)'; ctx.lineWidth = 0.01;
  ctx.beginPath();
  for (let y = -0.26; y < 0.3; y += 0.045) { ctx.moveTo(-0.06, y); ctx.lineTo(0.06, y + 0.03); }
  ctx.stroke();
  ctx.restore();
  glint(ctx, [[0.05, -0.2], [0.05, 0.24]], 0.014, 0.25);
  ctx.restore();
  // Seat cushion: lighter top, stitched seam
  panel(ctx, -0.34, 0.03, 0.71, 0.15, 0.07, FABRIC);
  ctx.save();
  roundRect(ctx, -0.34, 0.03, 0.71, 0.15, 0.07); ctx.clip();
  ctx.fillStyle = FABRIC_LIGHT; ctx.fillRect(-0.34, 0.12, 0.71, 0.06);
  ctx.restore();
  ctx.setLineDash([0.025, 0.02]);
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 0.008;
  ctx.beginPath(); ctx.moveTo(-0.28, 0.115); ctx.lineTo(0.32, 0.115); ctx.stroke();
  ctx.setLineDash([]);
  panel(ctx, -0.34, 0.03, 0.71, 0.15, 0.07, 'rgba(0,0,0,0)');
  // Armrest: post + pad
  tube(ctx, [[-0.02, 0.15], [0.02, 0.32]], 0.06, FRAME);
  panel(ctx, -0.13, 0.3, 0.38, 0.065, 0.032, FABRIC_DARK, OL * 0.8);
  glint(ctx, [[-0.08, 0.35], [0.2, 0.35]], 0.01, 0.35);
}

export const OFFICE_CHAIR: VehicleDef = {
  id: 'office-chair',
  name: 'Office Chair',
  blurb: 'Spins like a dream. Brakes like a nightmare.',
  price: 200,
  boxes: [
    { c: { x: 0.03, y: 0.1 }, hw: 0.33, hh: 0.065 }, // seat
    { c: { x: -0.37, y: 0.47 }, hw: 0.06, hh: 0.3, a: 0.1 }, // backrest
    { c: { x: 0, y: -0.17 }, hw: 0.04, hh: 0.19 }, // gas lift
    { c: { x: 0, y: -0.36 }, hw: 0.3, hh: 0.04, density: 900 }, // star base (ballast)
    { c: { x: 0.06, y: 0.33 }, hw: 0.18, hh: 0.025, density: 1 }, // armrest
  ],
  wheels: [
    { at: { x: -0.39, y: -0.68 }, r: 0.1, drive: true },
    { at: { x: 0.39, y: -0.68 }, r: 0.1, drive: true },
  ],
  pose: seatedPose({ hip: { x: -0.12, y: 0.22 }, lean: -0.08, foot: { x: 0.36, y: -0.32 }, hand: { x: 0.2, y: 0.36 } }),
  color: FABRIC,
  density: 110,
  topSpeed: 9.8,
  force: 850,
  lean: 1300,
  wheelFriction: 1.2,
  suspensionHz: 6,
  wheelStyle: { kind: 'caster', tire: '#22252b', hub: '#6b7380' },
  sound: { engine: 'chair', body: 'plastic' },
  draw,
};
