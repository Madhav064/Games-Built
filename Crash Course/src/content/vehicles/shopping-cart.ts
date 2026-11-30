// Starter vehicle: a shopping cart. Physics boxes and artwork live together so they stay in sync.

import { INK, OL, glint, panel, shape, tube } from '../../render/draw';
import type { V } from '../../core/types';
import { seatedPose } from './pose';
import type { VehicleDef } from './types';

const BASKET: V[] = [{ x: -0.68, y: -0.04 }, { x: 0.7, y: -0.04 }, { x: 0.83, y: 0.62 }, { x: -0.8, y: 0.76 }];
const METAL = '#d6dde4';
const PLASTIC = '#e04b3c';

function draw(ctx: CanvasRenderingContext2D, hubs: V[]): void {
  const basket = () => { ctx.beginPath(); BASKET.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); };
  const mesh = (x0: number, x1: number, y0: number, y1: number, step: number) => {
    ctx.strokeStyle = 'rgba(120,135,150,0.85)'; ctx.lineWidth = 0.018;
    ctx.beginPath();
    for (let x = x0; x <= x1; x += step) { ctx.moveTo(x, y0); ctx.lineTo(x + 0.06, y1); }
    for (let y = y0 + step / 2; y <= y1; y += step) { ctx.moveTo(x0, y); ctx.lineTo(x1, y - 0.02); }
    ctx.stroke();
  };
  // Caster forks down to wherever the wheels are now, with swivel housings.
  for (const h of hubs) {
    tube(ctx, [[h.x, -0.05], [h.x, h.y]], 0.075, METAL);
    panel(ctx, h.x - 0.055, -0.3, 0.11, 0.08, 0.025, '#5d646e', OL * 0.8);
  }
  // Bottom tray
  shape(ctx, [[-0.6, -0.25], [0.6, -0.25], [0.58, -0.15], [-0.58, -0.15]], 'rgba(205,220,232,0.35)', OL * 0.8);
  ctx.save();
  ctx.beginPath(); ctx.rect(-0.6, -0.25, 1.2, 0.1); ctx.clip();
  mesh(-0.6, 0.6, -0.25, -0.15, 0.1);
  ctx.restore();
  // Basket: translucent body + wire mesh
  basket();
  ctx.fillStyle = 'rgba(205,220,232,0.28)'; ctx.fill();
  ctx.save();
  basket(); ctx.clip();
  mesh(-0.9, 0.9, -0.1, 0.8, 0.11);
  ctx.restore();
  // Fold-down child seat at the back
  shape(ctx, [[-0.77, 0.72], [-0.44, 0.67], [-0.46, 0.48], [-0.74, 0.5]], 'rgba(205,220,232,0.4)', OL * 0.6);
  // Frame
  basket();
  ctx.strokeStyle = INK; ctx.lineWidth = 0.075; ctx.stroke();
  ctx.strokeStyle = METAL; ctx.lineWidth = 0.035; ctx.stroke();
  glint(ctx, [[-0.78, 0.765], [0.81, 0.63]], 0.012, 0.8);
  // Plastic corner bumpers
  for (const [x, y] of [[0.79, 0.56], [0.7, -0.02]] as const) panel(ctx, x - 0.05, y - 0.06, 0.1, 0.12, 0.04, PLASTIC, OL * 0.7);
  // Rider's grab bar and the push handle with its red grip
  tube(ctx, [[0.125, -0.02], [0.125, 0.68]], 0.075, METAL);
  tube(ctx, [[-0.8, 0.76], [-1.1, 0.86]], 0.075, METAL);
  ctx.strokeStyle = INK; ctx.lineWidth = 0.13;
  ctx.beginPath(); ctx.moveTo(-0.98, 0.82); ctx.lineTo(-1.14, 0.875); ctx.stroke();
  ctx.strokeStyle = PLASTIC; ctx.lineWidth = 0.08; ctx.stroke();
  glint(ctx, [[-1.0, 0.84], [-1.12, 0.88]], 0.016, 0.5);
}

export const SHOPPING_CART: VehicleDef = {
  id: 'shopping-cart',
  name: 'Shopping Cart',
  blurb: 'Squeaky wheel, questionable brakes.',
  price: 0,
  boxes: [
    { c: { x: 0, y: 0 }, hw: 0.7, hh: 0.05 }, // floor
    { c: { x: -0.72, y: 0.36 }, hw: 0.04, hh: 0.4, a: -0.12 }, // back wall
    { c: { x: 0.74, y: 0.3 }, hw: 0.04, hh: 0.33, a: 0.15 }, // front wall
    { c: { x: -0.92, y: 0.8 }, hw: 0.2, hh: 0.035, a: 0.25 }, // push handle
    { c: { x: 0.0, y: -0.2 }, hw: 0.55, hh: 0.05, density: 700 }, // lower rack (ballast keeps it low)
    { c: { x: 0.125, y: 0.36 }, hw: 0.025, hh: 0.32, density: 1 }, // grab bar
  ],
  wheels: [
    { at: { x: -0.52, y: -0.42 }, r: 0.17, drive: true },
    { at: { x: 0.52, y: -0.42 }, r: 0.17, drive: true },
  ],
  pose: seatedPose({ hip: { x: -0.32, y: 0.2 }, lean: -0.165, foot: { x: 0.5, y: 0.52 }, hand: { x: 0.12, y: 0.66 } }),
  color: '#9aa7b4',
  density: 120,
  topSpeed: 9.4,
  force: 1000,
  lean: 1500,
  wheelFriction: 1.4,
  suspensionHz: 5,
  wheelStyle: { kind: 'disc', tire: '#33363d', hub: '#e8ecef' },
  sound: { engine: 'cart', body: 'metal' },
  draw,
};
