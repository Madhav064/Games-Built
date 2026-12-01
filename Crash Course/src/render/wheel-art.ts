// Vehicle wheels, one look per WheelStyle. Drawn in the wheel's rotating frame; the shine is
// counter-rotated so it stays on the upper-left like real light.

import type { WheelStyle } from '../content/vehicles';
import { INK, OL, mix } from './draw';

export function drawVehicleWheel(ctx: CanvasRenderingContext2D, r: number, angle: number, s: WheelStyle): void {
  const circle = (rr: number, fill: string, lw = OL) => {
    ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2);
    ctx.fillStyle = fill; ctx.fill();
    if (lw) { ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke(); }
  };

  if (s.kind === 'tread') {
    // Chunky lugs around a tractor tyre.
    const n = Math.max(10, Math.round(r * 50));
    ctx.fillStyle = s.tire; ctx.strokeStyle = INK; ctx.lineWidth = OL * 0.7;
    for (let i = 0; i < n; i++) {
      ctx.save();
      ctx.rotate((i / n) * Math.PI * 2);
      ctx.beginPath(); ctx.rect(r - 0.03, -0.028, 0.06, 0.056); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }
  circle(r, s.tire);
  // Sidewall ring
  ctx.strokeStyle = mix(s.tire, '#ffffff', 0.12); ctx.lineWidth = 0.014;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2); ctx.stroke();

  const hubR = s.kind === 'caster' ? r * 0.48 : r * 0.56;
  circle(hubR, s.hub, OL * 0.8);
  const dark = mix(s.hub, INK, 0.35);
  if (s.kind === 'spoke') {
    ctx.strokeStyle = dark; ctx.lineWidth = r * 0.12;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.moveTo(Math.cos(a) * hubR * 0.3, Math.sin(a) * hubR * 0.3);
      ctx.lineTo(Math.cos(a) * hubR * 0.85, Math.sin(a) * hubR * 0.85);
    }
    ctx.stroke();
  } else if (s.kind === 'tread') {
    circle(hubR * 0.45, dark, OL * 0.6);
    ctx.fillStyle = mix(s.hub, '#ffffff', 0.4);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(Math.cos(a) * hubR * 0.7, Math.sin(a) * hubR * 0.7, r * 0.045, 0, Math.PI * 2); ctx.fill();
    }
  } else if (s.kind === 'disc') {
    ctx.fillStyle = dark;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(Math.cos(a) * hubR * 0.55, Math.sin(a) * hubR * 0.55, r * 0.07, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    // Caster: a thin rim line inside the hub.
    ctx.strokeStyle = dark; ctx.lineWidth = 0.012;
    ctx.beginPath(); ctx.arc(0, 0, hubR * 0.6, 0, Math.PI * 2); ctx.stroke();
  }
  // Axle cap
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(0, 0, Math.max(0.02, r * 0.1), 0, Math.PI * 2); ctx.fill();

  // Shine, fixed to the world
  ctx.save();
  ctx.rotate(-angle);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = r * 0.14;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.82, 1.9, 2.8); ctx.stroke();
  ctx.restore();
}
