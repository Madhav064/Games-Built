// Shop upgrades. They apply to whichever vehicle/rider is equipped.

import type { VehicleDef } from './vehicles';

export type UpgradeId = 'engine' | 'tires' | 'padding';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  desc: string;
  /** Price of each level in order; max level = prices.length. */
  prices: number[];
}

export const UPGRADES: UpgradeDef[] = [
  { id: 'engine', name: 'Engine', desc: 'Higher top speed and more push up hills.', prices: [60, 120, 220, 360, 540] },
  { id: 'tires', name: 'Tires', desc: 'Grip on slopes and steadier landings.', prices: [50, 100, 180, 300, 450] },
  { id: 'padding', name: 'Padding', desc: 'Bones take a harder hit before they crack.', prices: [80, 160, 280, 420, 600] },
];

export interface VehicleStats {
  /** m/s */
  topSpeed: number;
  /** N per driven wheel */
  force: number;
  lean: number;
  wheelFriction: number;
}

export function upgradeLevel(levels: Record<string, number>, id: UpgradeId): number {
  return levels[id] ?? 0;
}

/** Vehicle handling after upgrades. */
export function vehicleStats(def: VehicleDef, levels: Record<string, number>): VehicleStats {
  const engine = upgradeLevel(levels, 'engine');
  const tires = upgradeLevel(levels, 'tires');
  return {
    topSpeed: def.topSpeed * (1 + 0.06 * engine),
    force: def.force * (1 + 0.1 * engine),
    lean: def.lean * (1 + 0.03 * engine),
    wheelFriction: def.wheelFriction + 0.15 * tires,
  };
}

/** Extra hit (m/s of speed change) a bone can take before cracking. */
export function paddingBonus(levels: Record<string, number>): number {
  return 0.35 * upgradeLevel(levels, 'padding');
}
