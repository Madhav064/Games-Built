// Rider artwork: each body part drawn over its physics body, colours from the rider's look.
// Local frames: limbs run along +x from joint a to joint b; the head faces +x with +y up.
// Shading is lit from the sky (see shadeCapsule), so it stays consistent as the ragdoll tumbles.

import type { RiderLook } from '../content/riders';
import type { Rider } from '../entities/rider';
import { INK, OL, capsule, capsulePath, mix, outlineCapsule, shadeCapsule, starPath } from './draw';

export function drawRiderPart(ctx: CanvasRenderingContext2D, part: string, rider: Rider, time: number): void {
  const LOOK = rider.look;
  const geo = rider.geo.get(part);
  const body = rider.parts.get(part);
  if (!geo || !body) return;
  const angle = body.getAngle();
  const back = part.endsWith('B');
  const L = geo.len, r = geo.half;
  const a = -L / 2, b = L / 2;
  const bone = rider.bones.get(part);
  // Freshly broken parts pulse red for a moment after the X-ray.
  const since = bone?.broken ? time - bone.brokeAt : 99;
  const ink = since < 2.5 && Math.floor(since * 6) % 2 === 0 ? '#e0322f' : INK;

  if (part === 'head') { drawHead(ctx, r * 1.18, rider.knockedOut, ink, LOOK); return; }
  const skin = back ? LOOK.skinBack : LOOK.skin;
  const shirt = back ? LOOK.shirtBack : LOOK.shirt;
  const pants = back ? LOOK.pantsBack : LOOK.pants;

  if (part === 'torso') drawTorso(ctx, a, b, r, angle, ink, LOOK);
  else if (part.startsWith('upperArm')) drawUpperArm(ctx, a, b, L, r, angle, ink, skin, shirt);
  else if (part.startsWith('lowerArm')) drawLowerArm(ctx, a, b, r, angle, ink, skin);
  else if (part.startsWith('thigh')) { capsule(ctx, a, b, r, pants, ink); shadeCapsule(ctx, a, b, r, angle); outlineCapsule(ctx, a, b, r, ink); }
  else if (part.startsWith('shin')) drawShin(ctx, a, b, r, angle, ink, pants, back, LOOK);
}

// ---------------- body ----------------

function drawTorso(ctx: CanvasRenderingContext2D, a: number, b: number, r: number, angle: number, ink: string, LOOK: RiderLook): void {
  // Neck first, so the collar sits over it. Front of the chest = local -y.
  capsule(ctx, b - 0.06, b + 0.14, 0.058, LOOK.skin, ink);
  capsule(ctx, a, b, r, LOOK.shirt, ink);
  ctx.save();
  capsulePath(ctx, a, b, r);
  ctx.clip();
  // Trousers and belt at the hip end
  ctx.fillStyle = LOOK.pants;
  ctx.fillRect(a - r, -r, r + 0.12, r * 2);
  ctx.fillStyle = mix(LOOK.pants, INK, 0.55);
  ctx.fillRect(a + 0.1, -r, 0.045, r * 2);
  ctx.fillStyle = '#d8b04a';
  ctx.fillRect(a + 0.105, -r, 0.035, r * 0.45); // buckle
  // A seam down the side and a hem line
  ctx.strokeStyle = mix(LOOK.shirt, INK, 0.25); ctx.lineWidth = 0.014;
  ctx.beginPath(); ctx.moveTo(a + 0.18, r * 0.15); ctx.lineTo(b - 0.06, r * 0.15); ctx.stroke();
  ctx.restore();
  shadeCapsule(ctx, a, b, r, angle);
  // Collar
  ctx.fillStyle = mix(LOOK.shirt, '#ffffff', 0.25); ctx.strokeStyle = ink; ctx.lineWidth = OL * 0.55;
  ctx.beginPath();
  ctx.moveTo(b + 0.02, -r * 0.2); ctx.lineTo(b - 0.1, -r * 0.92); ctx.lineTo(b - 0.01, -r * 0.98);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  if (LOOK.tie) {
    // Tie hugging the front of the chest.
    ctx.save();
    capsulePath(ctx, a, b, r); ctx.clip();
    ctx.fillStyle = LOOK.tie; ctx.strokeStyle = ink; ctx.lineWidth = OL * 0.5;
    ctx.beginPath();
    ctx.moveTo(b - 0.06, -r); ctx.lineTo(b - 0.07, -r * 0.62); ctx.lineTo(b - 0.12, -r * 0.6);
    ctx.lineTo(b - 0.36, -r * 0.72); ctx.lineTo(b - 0.4, -r); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = mix(LOOK.tie, INK, 0.3);
    ctx.fillRect(b - 0.11, -r, 0.05, r * 0.36); // knot
    ctx.restore();
  } else {
    // Little chest logo so the shirt reads as a shirt.
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.arc(b - 0.18, -r * 0.5, 0.026, 0, Math.PI * 2); ctx.fill();
  }
  outlineCapsule(ctx, a, b, r, ink);
}

function drawUpperArm(ctx: CanvasRenderingContext2D, a: number, b: number, L: number, r: number, angle: number, ink: string, skin: string, shirt: string): void {
  capsule(ctx, a, b, r, skin, ink);
  // Short sleeve with a cuff
  const cuff = a + L * 0.55;
  ctx.save();
  capsulePath(ctx, a, b, r); ctx.clip();
  ctx.fillStyle = shirt; ctx.fillRect(a - r, -r, cuff - a + r, r * 2);
  ctx.fillStyle = mix(shirt, INK, 0.2); ctx.fillRect(cuff - 0.025, -r, 0.025, r * 2);
  ctx.restore();
  shadeCapsule(ctx, a, b, r, angle);
  ctx.strokeStyle = ink; ctx.lineWidth = OL * 0.6;
  ctx.beginPath(); ctx.moveTo(cuff, -r); ctx.lineTo(cuff, r); ctx.stroke();
  outlineCapsule(ctx, a, b, r, ink);
}

function drawLowerArm(ctx: CanvasRenderingContext2D, a: number, b: number, r: number, angle: number, ink: string, skin: string): void {
  capsule(ctx, a, b, r, skin, ink);
  shadeCapsule(ctx, a, b, r, angle);
  outlineCapsule(ctx, a, b, r, ink);
  // Mitten hand with a thumb
  const hr = r * 1.4;
  ctx.fillStyle = skin; ctx.strokeStyle = ink; ctx.lineWidth = OL;
  ctx.beginPath(); ctx.ellipse(b + 0.01, -r * 0.55, hr * 0.42, hr * 0.62, 0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); // thumb
  ctx.beginPath(); ctx.arc(b + 0.015, 0, hr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = mix(skin, INK, 0.35); ctx.lineWidth = 0.012;
  ctx.beginPath(); ctx.arc(b + 0.015, 0, hr * 0.55, -0.6, 0.6); ctx.stroke(); // knuckle crease
}

function drawShin(ctx: CanvasRenderingContext2D, a: number, b: number, r: number, angle: number, ink: string, pants: string, back: boolean, LOOK: RiderLook): void {
  capsule(ctx, a, b - 0.03, r, pants, ink);
  ctx.save();
  capsulePath(ctx, a, b - 0.03, r); ctx.clip();
  ctx.fillStyle = mix(pants, INK, 0.22); ctx.fillRect(b - 0.11, -r, 0.03, r * 2); // turn-up
  ctx.restore();
  shadeCapsule(ctx, a, b - 0.03, r, angle);
  outlineCapsule(ctx, a, b - 0.03, r, ink);
  drawShoe(ctx, b, ink, back ? mix(LOOK.shoe, INK, 0.18) : LOOK.shoe, LOOK.sole);
}

/** Sneaker at the end of the shin: u runs along the shin, toes point along local +y. */
function drawShoe(ctx: CanvasRenderingContext2D, b: number, ink: string, shoe: string, sole: string): void {
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(b - 0.075, -0.06);
    ctx.lineTo(b - 0.065, 0.06);
    ctx.quadraticCurveTo(b - 0.05, 0.215, b + 0.02, 0.22);
    ctx.quadraticCurveTo(b + 0.08, 0.22, b + 0.08, 0.16);
    ctx.lineTo(b + 0.08, -0.06);
    ctx.quadraticCurveTo(b + 0.08, -0.09, b + 0.045, -0.09);
    ctx.lineTo(b - 0.05, -0.085);
    ctx.closePath();
  };
  path();
  ctx.fillStyle = shoe; ctx.fill();
  ctx.save();
  path(); ctx.clip();
  ctx.fillStyle = sole; ctx.fillRect(b + 0.04, -0.1, 0.05, 0.34); // sole
  ctx.fillStyle = mix(shoe, INK, 0.12); ctx.fillRect(b - 0.1, 0.13, 0.2, 0.1); // toe cap
  ctx.restore();
  ctx.strokeStyle = mix(shoe, INK, 0.45); ctx.lineWidth = 0.014;
  ctx.beginPath();
  for (const v of [0.0, 0.045, 0.09]) { ctx.moveTo(b - 0.065, v); ctx.lineTo(b - 0.025, v + 0.012); }
  ctx.stroke();
  path();
  ctx.strokeStyle = ink; ctx.lineWidth = OL; ctx.stroke();
}

// ---------------- head ----------------

/** Side-profile head of radius r, facing +x. Also used for the shop portraits. */
export function drawHead(ctx: CanvasRenderingContext2D, r: number, ko: boolean, ink: string, LOOK: RiderLook): void {
  const style = LOOK.hairStyle ?? 'short';
  const shadeSkin = mix(LOOK.skin, LOOK.skinBack, 0.85);

  if (style === 'ponytail') drawPonytail(ctx, r, ink, LOOK.hair);

  // Skull + nose + jaw as one silhouette: ink pass, then fill pass.
  const parts = () => {
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.moveTo(r * 1.19, -r * 0.04); ctx.arc(r * 0.98, -r * 0.04, r * 0.21, 0, Math.PI * 2);
    ctx.moveTo(r * 0.94, -r * 0.5); ctx.ellipse(r * 0.32, -r * 0.5, r * 0.62, r * 0.46, 0, 0, Math.PI * 2);
  };
  parts(); ctx.strokeStyle = ink; ctx.lineWidth = OL * 2; ctx.stroke();
  parts(); ctx.fillStyle = LOOK.skin; ctx.fill('nonzero');

  // Soft shadow on the back of the head and under the jaw.
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = shadeSkin; ctx.fillRect(-r * 1.1, -r * 1.1, r * 2.2, r * 2.2);
  ctx.fillStyle = LOOK.skin; ctx.beginPath(); ctx.arc(r * 0.2, r * 0.16, r * 0.98, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  drawHair(ctx, r, ink, LOOK, style);

  // Ear
  ctx.fillStyle = LOOK.skin; ctx.strokeStyle = ink; ctx.lineWidth = OL * 0.65;
  ctx.beginPath(); ctx.ellipse(-r * 0.3, -r * 0.1, r * 0.15, r * 0.21, 0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = mix(LOOK.skin, INK, 0.45); ctx.lineWidth = 0.012;
  ctx.beginPath(); ctx.arc(-r * 0.31, -r * 0.1, r * 0.08, -1.3, 1.5); ctx.stroke();

  // Cheek
  ctx.fillStyle = 'rgba(232,108,96,0.28)';
  ctx.beginPath(); ctx.arc(r * 0.34, -r * 0.24, r * 0.17, 0, Math.PI * 2); ctx.fill();

  // Brow
  const brow = style === 'bald' ? mix(LOOK.hair, INK, 0.25) : mix(LOOK.hair, INK, 0.35);
  ctx.strokeStyle = brow; ctx.lineWidth = 0.028; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(r * 0.36, r * 0.42); ctx.quadraticCurveTo(r * 0.54, r * 0.52, r * 0.74, r * 0.44); ctx.stroke();

  // Eye
  const ex = r * 0.53, ey = r * 0.13;
  if (ko) {
    ctx.strokeStyle = INK; ctx.lineWidth = 0.024;
    const k = r * 0.15;
    ctx.beginPath();
    ctx.moveTo(ex - k, ey - k); ctx.lineTo(ex + k, ey + k);
    ctx.moveTo(ex - k, ey + k); ctx.lineTo(ex + k, ey - k);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = INK; ctx.lineWidth = OL * 0.5;
    ctx.beginPath(); ctx.ellipse(ex, ey, r * 0.15, r * 0.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(ex + r * 0.05, ey - r * 0.01, r * 0.085, r * 0.125, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(ex + r * 0.08, ey + r * 0.05, r * 0.035, 0, Math.PI * 2); ctx.fill();
  }

  if (LOOK.glasses) {
    ctx.fillStyle = 'rgba(235,245,255,0.35)'; ctx.strokeStyle = INK; ctx.lineWidth = 0.016;
    ctx.beginPath(); ctx.arc(ex + r * 0.04, ey, r * 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 0.012;
    ctx.beginPath(); ctx.arc(ex + r * 0.04, ey, r * 0.21, 1.9, 2.6); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 0.02;
    ctx.beginPath(); ctx.moveTo(ex - r * 0.26, ey + r * 0.04); ctx.lineTo(-r * 0.22, ey + r * 0.02); ctx.stroke();
  }

  // Mouth
  ctx.strokeStyle = INK; ctx.lineWidth = 0.022;
  if (ko) {
    ctx.fillStyle = '#7a2b2b';
    ctx.beginPath(); ctx.ellipse(r * 0.7, -r * 0.48, r * 0.12, r * 0.1, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(r * 0.5, -r * 0.42); ctx.quadraticCurveTo(r * 0.7, -r * 0.6, r * 0.9, -r * 0.4); ctx.stroke();
  }

  if (LOOK.moustache) {
    // Bushy, drooping either side of the nose.
    ctx.fillStyle = LOOK.moustache; ctx.strokeStyle = INK; ctx.lineWidth = 0.014;
    ctx.beginPath();
    ctx.moveTo(r * 0.44, -r * 0.4);
    ctx.quadraticCurveTo(r * 0.5, -r * 0.12, r * 0.8, -r * 0.14);
    ctx.quadraticCurveTo(r * 1.08, -r * 0.12, r * 1.12, -r * 0.42);
    ctx.quadraticCurveTo(r * 0.98, -r * 0.34, r * 0.86, -r * 0.42);
    ctx.quadraticCurveTo(r * 0.74, -r * 0.3, r * 0.62, -r * 0.44);
    ctx.quadraticCurveTo(r * 0.54, -r * 0.34, r * 0.44, -r * 0.4);
    ctx.fill(); ctx.stroke();
  }
}

function hairPath(ctx: CanvasRenderingContext2D, r: number, style: NonNullable<RiderLook['hairStyle']>): void {
  const P = (x: number, y: number): [number, number] => [x * r, y * r];
  const m = (x: number, y: number) => ctx.moveTo(...P(x, y));
  const l = (x: number, y: number) => ctx.lineTo(...P(x, y));
  const q = (cx: number, cy: number, x: number, y: number) => ctx.quadraticCurveTo(...P(cx, cy), ...P(x, y));
  ctx.beginPath();
  if (style === 'bald') {
    // A fringe around the back and sides.
    m(-0.5, 0.42); q(-1.02, 0.45, -1.04, -0.02); l(-0.9, -0.4); l(-0.6, -0.34); q(-0.4, 0.05, -0.5, 0.42);
  } else if (style === 'neat') {
    // Combed with a side parting, flatter on top.
    m(0.72, 0.5); q(0.62, 1.02, -0.05, 1.07); q(-0.92, 1.04, -1.04, 0.25); l(-0.94, -0.24); l(-0.56, -0.2);
    q(-0.4, 0.34, 0.02, 0.5); q(0.45, 0.6, 0.72, 0.5);
  } else {
    // Short and a bit tousled, with a fringe.
    m(0.66, 0.56); q(0.6, 1.12, -0.08, 1.1); q(-0.98, 1.02, -1.06, 0.2); l(-0.95, -0.32); l(-0.58, -0.26);
    q(-0.44, 0.3, -0.06, 0.48); q(0.22, 0.66, 0.36, 0.5); q(0.5, 0.66, 0.66, 0.56);
  }
  ctx.closePath();
}

function drawHair(ctx: CanvasRenderingContext2D, r: number, ink: string, LOOK: RiderLook, style: NonNullable<RiderLook['hairStyle']>): void {
  const hair = LOOK.hair;
  hairPath(ctx, r, style);
  ctx.fillStyle = hair; ctx.fill();
  // Shadow along the underside, shine on top.
  ctx.save();
  hairPath(ctx, r, style); ctx.clip();
  ctx.fillStyle = mix(hair, INK, 0.3);
  ctx.beginPath(); ctx.arc(r * 0.25, r * 1.05, r * 1.1, 0, Math.PI * 2); ctx.rect(-r * 2, -r * 2, r * 4, r * 4); ctx.fill('evenodd');
  ctx.strokeStyle = mix(hair, '#ffffff', 0.35); ctx.lineWidth = r * 0.1;
  ctx.beginPath(); ctx.arc(-r * 0.1, r * 0.2, r * 0.72, 1.2, 1.9); ctx.stroke();
  ctx.restore();
  hairPath(ctx, r, style);
  ctx.strokeStyle = ink; ctx.lineWidth = OL; ctx.stroke();

  if (style === 'bald') {
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = r * 0.12;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.72, Math.PI * 0.3, Math.PI * 0.55); ctx.stroke();
  }
  if (LOOK.headband) {
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, r * 1.06, 0, Math.PI * 2); ctx.clip();
    const band = () => { ctx.beginPath(); ctx.moveTo(-r * 1.1, r * 0.36); ctx.quadraticCurveTo(0, r * 0.7, r * 1.1, r * 0.5); };
    band(); ctx.strokeStyle = ink; ctx.lineWidth = r * 0.3 + OL; ctx.stroke();
    band(); ctx.strokeStyle = LOOK.headband; ctx.lineWidth = r * 0.3; ctx.stroke();
    ctx.restore();
  }
}

function drawPonytail(ctx: CanvasRenderingContext2D, r: number, ink: string, hair: string): void {
  // Tied high at the back, hanging down behind the neck.
  ctx.save();
  ctx.translate(-r * 0.92, r * 0.42);
  ctx.fillStyle = hair; ctx.strokeStyle = ink; ctx.lineWidth = OL;
  ctx.beginPath();
  ctx.moveTo(r * 0.05, r * 0.08);
  ctx.quadraticCurveTo(-r * 0.4, r * 0.05, -r * 0.34, -r * 0.6);
  ctx.quadraticCurveTo(-r * 0.3, -r * 0.82, -r * 0.18, -r * 0.9);
  ctx.quadraticCurveTo(-r * 0.12, -r * 0.4, r * 0.1, -r * 0.14);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = mix(hair, '#ffffff', 0.25);
  ctx.beginPath(); ctx.ellipse(-r * 0.02, -r * 0.02, r * 0.13, r * 0.07, -0.4, 0, Math.PI * 2); ctx.fill(); // hair tie
  ctx.restore();
}

export function drawDizzy(ctx: CanvasRenderingContext2D, rider: Rider): void {
  const p = rider.head.getPosition();
  const t = performance.now() / 300;
  ctx.fillStyle = '#ffd23f';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.02;
  for (let i = 0; i < 3; i++) {
    const a = t + (i * Math.PI * 2) / 3;
    starPath(ctx, p.x + Math.cos(a) * 0.28, p.y + 0.32 + Math.sin(a) * 0.08, 0.08, t);
    ctx.fill();
    ctx.stroke();
  }
}
