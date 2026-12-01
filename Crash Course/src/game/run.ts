// One attempt at a stage: builds the physics world, steps it, and applies the rules
// (finish, wipeout, fractures, limb pops, jump pads). Knows nothing about menus or drawing.

import { World, type Body, type Contact, type ContactImpulse } from 'planck';
import type { RiderDef } from '../content/riders';
import { paddingBonus, vehicleStats } from '../content/upgrades';
import type { VehicleDef } from '../content/vehicles';
import type { Controls } from '../core/input';
import type { Tag } from '../core/types';
import { Rider } from '../entities/rider';
import { Vehicle } from '../entities/vehicle';
import type { Fx } from '../render/fx';
import { buildLevel, type BuiltLevel } from '../world/build-level';
import type { LevelDef } from '../world/level-types';
import { TUNE, WIPEOUT } from './tuning';

export type RunState = 'playing' | 'won' | 'wipeout';

export interface RunSetup {
  level: LevelDef;
  rider: RiderDef;
  vehicle: VehicleDef;
  upgrades: Record<string, number>;
}

/** What hit something, for sound: the rider's body, the vehicle, a wheel landing, or an obstacle. */
export type ImpactKind = 'body' | 'vehicle' | 'wheel' | 'wood' | 'ball';

export interface RunHooks {
  /** Bones cracked this step (part names). */
  onFracture?(parts: string[]): void;
  /** Something big happened (limb pop): shake the screen. */
  onBigHit?(strength: number): void;
  /** Strongest hit of each kind this step; strength is the speed change in m/s. */
  onImpact?(kind: ImpactKind, strength: number, x: number): void;
  onPop?(): void;
  onKnockout?(): void;
  /** The rider has come out of the seat. */
  onEject?(): void;
  onPad?(): void;
  onFinish?(): void;
}

