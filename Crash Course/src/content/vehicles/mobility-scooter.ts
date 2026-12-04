// Mobility scooter: long, low and heavy. Slow off the line, but it climbs anything and rarely tips.

import type { V } from '../../core/types';
import { INK, OL, glint, mix, panel, roundRect, shape, tube } from '../../render/draw';
import { seatedPose } from './pose';
import type { VehicleDef } from './types';

const BODY = '#d8473a';
const BODY_DARK = '#a8342b';
const BODY_LIGHT = mix(BODY, '#ffffff', 0.3);
const SEAT = '#2f3542';
const CHROME = '#c9d1d9';
const CREAM = '#f3e7cf';

function fender(ctx: CanvasRenderingContext2D, h: V, r: number): void {
  ctx.beginPath(); ctx.arc(h.x, h.y, r, 0.25, Math.PI - 0.25);
  ctx.strokeStyle = INK; ctx.lineWidth = 0.1; ctx.stroke();
  ctx.strokeStyle = BODY_DARK; ctx.lineWidth = 0.055; ctx.stroke();
}

function draw(ctx: CanvasRenderingContext2D, hubs: V[]): void {
  const [rear, front] = hubs;
  // Safety flag on a whip pole at the back
  tube(ctx, [[-0.66, -0.1], [-0.76, 1.5]], 0.04, '#e9e4d8');
  ctx.beginPath();
  ctx.moveTo(-0.76, 1.5); ctx.quadraticCurveTo(-0.6, 1.5, -0.44, 1.42); ctx.quadraticCurveTo(-0.6, 1.36, -0.75, 1.3); ctx.closePath();
  ctx.fillStyle = '#f28c28'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = OL * 0.8; ctx.stroke();
  // Wheel arches
  fender(ctx, rear, 0.28);
  fender(ctx, front, 0.28);
  // Deck shroud: paint highlight, cream pinstripe, rubber mat, rear reflector
  const deck: [number, number][] = [[-0.8, -0.25], [0.5, -0.25], [0.6, -0.1], [-0.74, -0.1]];
  shape(ctx, deck, BODY);
  ctx.save();
  shape(ctx, deck, BODY, 0); ctx.clip();
  ctx.fillStyle = BODY_LIGHT; ctx.fillRect(-0.85, -0.15, 1.5, 0.05);
  ctx.fillStyle = CREAM; ctx.fillRect(-0.85, -0.21, 1.5, 0.02);
  ctx.restore();
  shape(ctx, deck, 'rgba(0,0,0,0)');
  panel(ctx, -0.12, -0.14, 0.6, 0.05, 0.02, '#3a3f48', OL * 0.7);
  panel(ctx, -0.83, -0.22, 0.05, 0.07, 0.015, '#ff6b4a', OL * 0.6);
  // Front shroud, headlight with glow, rubber bumper
  const nose: [number, number][] = [[0.42, -0.25], [0.8, -0.25], [0.82, 0.02], [0.66, 0.12], [0.5, 0.1], [0.42, -0.1]];
  shape(ctx, nose, BODY);
  ctx.save();
  shape(ctx, nose, BODY, 0); ctx.clip();
  ctx.fillStyle = BODY_LIGHT; ctx.fillRect(0.4, 0.02, 0.5, 0.12);
  ctx.restore();
  shape(ctx, nose, 'rgba(0,0,0,0)');
  ctx.fillStyle = 'rgba(255,226,138,0.35)';
  ctx.beginPath(); ctx.ellipse(0.82, -0.06, 0.1, 0.12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe28a'; ctx.strokeStyle = INK; ctx.lineWidth = OL * 0.7;
  ctx.beginPath(); ctx.ellipse(0.78, -0.06, 0.04, 0.06, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  panel(ctx, 0.74, -0.27, 0.1, 0.09, 0.03, '#2e3138', OL * 0.7);
  // Wire basket on the front
  shape(ctx, [[0.5, 0.12], [0.86, 0.12], [0.9, 0.4], [0.48, 0.4]], 'rgba(205,220,232,0.25)', OL * 0.8);
  ctx.strokeStyle = 'rgba(110,125,140,0.9)'; ctx.lineWidth = 0.015;
  ctx.beginPath();
  for (let x = 0.55; x < 0.88; x += 0.07) { ctx.moveTo(x, 0.13); ctx.lineTo(x + 0.01, 0.39); }
  ctx.moveTo(0.49, 0.26); ctx.lineTo(0.88, 0.26);
  ctx.stroke();
  // Tiller, dashboard and handlebar
  tube(ctx, [[0.55, -0.12], [0.36, 0.64]], 0.08, CHROME);
  glint(ctx, [[0.535, -0.08], [0.355, 0.6]], 0.012, 0.8);
  ctx.save();
  ctx.translate(0.39, 0.57); ctx.rotate(0.24);
  panel(ctx, -0.07, -0.05, 0.14, 0.1, 0.03, '#2e3138', OL * 0.8);
  ctx.fillStyle = '#9fe0b0'; ctx.beginPath(); ctx.arc(0, 0, 0.026, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  tube(ctx, [[0.27, 0.67], [0.45, 0.62]], 0.08, '#2a2d33');
  // Seat post, seat, backrest and an armrest
  tube(ctx, [[-0.3, -0.13], [-0.3, 0.1]], 0.08, CHROME);
  panel(ctx, -0.57, 0.09, 0.54, 0.15, 0.06, SEAT);
  ctx.save();
  roundRect(ctx, -0.57, 0.09, 0.54, 0.15, 0.06); ctx.clip();
  ctx.fillStyle = mix(SEAT, '#ffffff', 0.15); ctx.fillRect(-0.6, 0.18, 0.6, 0.07);
  ctx.restore();
  panel(ctx, -0.57, 0.09, 0.54, 0.15, 0.06, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.translate(-0.55, 0.43);
  ctx.rotate(0.12);
  panel(ctx, -0.065, -0.24, 0.13, 0.48, 0.055, SEAT);
  glint(ctx, [[0.035, -0.16], [0.035, 0.18]], 0.012, 0.25);
  ctx.restore();
  tube(ctx, [[-0.52, 0.36], [-0.22, 0.36], [-0.22, 0.24]], 0.045, '#2a2d33');
}

export const MOBILITY_SCOOTER: VehicleDef = {
  id: 'mobility-scooter',
  name: 'Mobility Scooter',
  blurb: 'Top speed of a brisk walk. Stops for nothing.',
  price: 350,
  boxes: [
    { c: { x: 0.02, y: -0.17 }, hw: 0.74, hh: 0.06, density: 800 }, // deck (ballast)
    { c: { x: -0.3, y: -0.02 }, hw: 0.04, hh: 0.13 }, // seat post
    { c: { x: -0.3, y: 0.165 }, hw: 0.27, hh: 0.075 }, // seat
    { c: { x: -0.55, y: 0.43 }, hw: 0.06, hh: 0.24, a: 0.12 }, // backrest
    { c: { x: 0.455, y: 0.26 }, hw: 0.035, hh: 0.4, a: 0.24 }, // tiller
    { c: { x: 0.64, y: -0.04 }, hw: 0.17, hh: 0.14 }, // front shroud
  ],
  wheels: [
    { at: { x: -0.5, y: -0.48 }, r: 0.2, drive: true },
    { at: { x: 0.6, y: -0.48 }, r: 0.2, drive: true },
  ],
  pose: seatedPose({ hip: { x: -0.3, y: 0.3 }, lean: 0.12, foot: { x: 0.3, y: -0.09 }, hand: { x: 0.34, y: 0.64 } }),
  color: BODY,
  density: 120,
  topSpeed: 9.0,
  force: 1150,
  lean: 1700,
  wheelFriction: 1.5,
  suspensionHz: 5,
  artTop: 1.5,
  wheelStyle: { kind: 'spoke', tire: '#24272d', hub: '#c9d1d9' },
  sound: { engine: 'scooter', body: 'plastic' },
  draw,
};
