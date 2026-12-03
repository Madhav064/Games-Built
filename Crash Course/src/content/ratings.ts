// 1-5 ratings shown in the shop, worked out from the real physics numbers so they never drift.

import type { RiderDef } from './riders';
import type { VehicleDef } from './vehicles';

export interface Rating { label: string; value: number }

const clamp = (v: number) => Math.max(1, Math.min(5, Math.round(v)));
const RIDER_KG = 72;
const WHEEL_DENSITY = 90; // matches entities/vehicle.ts

export function riderRatings(r: RiderDef): Rating[] {
  return [
    { label: 'Toughness', value: clamp(3 + r.toughness / 0.35) },
    { label: 'Grip', value: clamp(3 + (r.grip - 1) / 0.12) },
  ];
}

/** Rough total mass with a rider aboard (kg). */
export function vehicleMass(v: VehicleDef): number {
  let m = RIDER_KG;
  for (const b of v.boxes) m += 4 * b.hw * b.hh * (b.density ?? v.density);
  for (const w of v.wheels) m += Math.PI * w.r * w.r * WHEEL_DENSITY;
  return m;
}

export function vehicleRatings(v: VehicleDef): Rating[] {
  const push = v.force * v.wheels.filter((w) => w.drive).length;
  const accel = push / vehicleMass(v);
  return [
    { label: 'Speed', value: clamp((v.topSpeed - 8.4) * 2 + 1) },
    { label: 'Power', value: clamp((accel - 4) / 2) },
  ];
}
