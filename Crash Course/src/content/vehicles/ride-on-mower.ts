// Ride-on mower: big wheels, four-wheel drive and a strong engine. The fastest thing in the shed.

import type { V } from '../../core/types';
import { INK, OL, glint, mix, panel, roundRect, shape, tube } from '../../render/draw';
import { seatedPose } from './pose';
import type { VehicleDef } from './types';

const BODY = '#e2552b';
const BODY_DARK = '#b33f1d';
const BODY_LIGHT = mix(BODY, '#ffffff', 0.3);
const SEAT = '#2b2f36';
const STEEL = '#3a3f48';

/** Fills an outlined polygon with a lighter band across its top. */
function paintedShape(ctx: CanvasRenderingContext2D, pts: [number, number][], bandY: number): void {
  shape(ctx, pts, BODY);
  ctx.save();
  shape(ctx, pts, BODY, 0); ctx.clip();
  ctx.fillStyle = BODY_LIGHT; ctx.fillRect(-1, bandY, 2, 0.3);
  ctx.restore();
  shape(ctx, pts, 'rgba(0,0,0,0)');
}

function draw(ctx: CanvasRenderingContext2D, hubs: V[]): void {
  const [rear, front] = hubs;
  // Cutting deck slung under the middle, with its side chute and a few clippings
  shape(ctx, [[-0.12, -0.4], [0.36, -0.4], [0.4, -0.3], [-0.16, -0.3]], '#4a4f57');
  shape(ctx, [[0.3, -0.38], [0.46, -0.44], [0.48, -0.36], [0.36, -0.32]], '#5b616a', OL * 0.7);
  ctx.fillStyle = '#7cbf4a';
  for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(-0.06 + i * 0.1, -0.43, 0.018, 0, Math.PI * 2); ctx.fill(); }
  // Front axle strut down to the front wheel
  tube(ctx, [[0.44, -0.24], [front.x, front.y]], 0.07, STEEL);
  // Frame and footboard with tread-plate dots
  panel(ctx, -0.7, -0.31, 1.2, 0.13, 0.04, STEEL);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  for (let x = -0.05; x < 0.42; x += 0.07) { ctx.beginPath(); ctx.arc(x, -0.21, 0.012, 0, Math.PI * 2); ctx.fill(); }
  // Hood: highlight, cream stripe, side vents, grille and headlight
  paintedShape(ctx, [[0.12, -0.17], [0.76, -0.17], [0.76, 0.02], [0.62, 0.12], [0.2, 0.12], [0.12, 0.04]], 0.05);
  ctx.strokeStyle = '#f3e7cf'; ctx.lineWidth = 0.035;
  ctx.beginPath(); ctx.moveTo(0.18, -0.02); ctx.lineTo(0.66, -0.02); ctx.stroke();
  ctx.strokeStyle = BODY_DARK; ctx.lineWidth = 0.02;
  ctx.beginPath();
  for (const x of [0.3, 0.38, 0.46]) { ctx.moveTo(x, -0.13); ctx.lineTo(x + 0.04, -0.06); }
  ctx.stroke();
  panel(ctx, 0.69, -0.14, 0.08, 0.12, 0.02, '#2e3138', OL * 0.6);
  ctx.strokeStyle = '#6b717a'; ctx.lineWidth = 0.012;
  ctx.beginPath();
  for (let y = -0.11; y < -0.03; y += 0.03) { ctx.moveTo(0.705, y); ctx.lineTo(0.755, y); }
  ctx.stroke();
  ctx.fillStyle = '#ffe28a'; ctx.strokeStyle = INK; ctx.lineWidth = OL * 0.6;
  ctx.beginPath(); ctx.ellipse(0.7, 0.06, 0.035, 0.03, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Exhaust stack
  tube(ctx, [[0.22, 0.1], [0.22, 0.25]], 0.06, '#8a9099');
  panel(ctx, 0.185, 0.24, 0.07, 0.035, 0.01, '#5b616a', OL * 0.6);
  // Rear body and the big fender over the back wheel
  paintedShape(ctx, [[-0.74, -0.16], [-0.1, -0.16], [-0.1, 0.0], [-0.22, 0.1], [-0.66, 0.1], [-0.76, 0.0]], 0.04);
  ctx.beginPath(); ctx.arc(rear.x, rear.y, 0.37, 0.4, Math.PI - 0.4);
  ctx.strokeStyle = INK; ctx.lineWidth = 0.1; ctx.stroke();
  ctx.strokeStyle = BODY_DARK; ctx.lineWidth = 0.055; ctx.stroke();
  ctx.beginPath(); ctx.arc(rear.x, rear.y, 0.37, 1.0, 2.0);
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 0.014; ctx.stroke();
  // Steering column and wheel (seen edge-on)
  tube(ctx, [[0.3, 0.08], [0.15, 0.52]], 0.07, '#2a2d33');
  ctx.save();
  ctx.translate(0.15, 0.53);
  ctx.rotate(-0.35);
  panel(ctx, -0.14, -0.03, 0.28, 0.06, 0.03, '#2a2d33', OL * 0.8);
  glint(ctx, [[-0.1, 0.012], [0.1, 0.012]], 0.01, 0.4);
  ctx.restore();
  // Seat with a padded top, and the backrest
  panel(ctx, -0.64, 0.1, 0.48, 0.13, 0.055, SEAT);
  ctx.save();
  roundRect(ctx, -0.64, 0.1, 0.48, 0.13, 0.055); ctx.clip();
  ctx.fillStyle = mix(SEAT, '#ffffff', 0.15); ctx.fillRect(-0.7, 0.18, 0.6, 0.06);
  ctx.restore();
  panel(ctx, -0.64, 0.1, 0.48, 0.13, 0.055, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.translate(-0.6, 0.38);
  ctx.rotate(0.15);
  panel(ctx, -0.06, -0.2, 0.12, 0.4, 0.055, SEAT);
  glint(ctx, [[0.03, -0.13], [0.03, 0.14]], 0.012, 0.25);
  ctx.restore();
}

export const RIDE_ON_MOWER: VehicleDef = {
  id: 'ride-on-mower',
  name: 'Ride-on Mower',
  blurb: 'Big wheels, big engine, zero lawn left.',
  price: 500,
  boxes: [
    { c: { x: -0.1, y: -0.23 }, hw: 0.58, hh: 0.07, density: 750 }, // frame (ballast)
    { c: { x: 0.44, y: -0.03 }, hw: 0.32, hh: 0.14 }, // hood
    { c: { x: -0.42, y: -0.03 }, hw: 0.31, hh: 0.13 }, // rear body
    { c: { x: -0.4, y: 0.16 }, hw: 0.23, hh: 0.06 }, // seat
    { c: { x: -0.6, y: 0.38 }, hw: 0.05, hh: 0.2, a: 0.15 }, // backrest
    { c: { x: 0.225, y: 0.31 }, hw: 0.03, hh: 0.22, a: 0.34 }, // steering column
  ],
  wheels: [
    { at: { x: -0.42, y: -0.36 }, r: 0.3, drive: true },
    { at: { x: 0.6, y: -0.48 }, r: 0.18, drive: true },
  ],
  pose: seatedPose({ hip: { x: -0.4, y: 0.27 }, lean: 0.08, foot: { x: 0.22, y: -0.1 }, hand: { x: 0.15, y: 0.53 } }),
  color: BODY,
  density: 120,
  topSpeed: 11,
  force: 1900,
  lean: 1900,
  wheelFriction: 1.6,
  suspensionHz: 5.5,
  wheelStyle: { kind: 'tread', tire: '#26292e', hub: '#f0c34a' },
  sound: { engine: 'mower', body: 'metal' },
  draw,
};
