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

