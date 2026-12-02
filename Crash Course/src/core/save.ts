// The player's saved profile: coins, stage records, upgrades, unlocks, selection and settings.
// One object, saved to localStorage after every change. Safe when storage is blocked.

import { GAME } from '../config';

export interface Settings {
  /** 0..1 */
  sfxVolume: number;
  /** 0..1 */
  musicVolume: number;
  /** Quick mute (M key / speaker button); keeps the volumes. */
  muted: boolean;
  shake: boolean;
  /** Softer X-ray: no white flash, no strobing. */
  reduceFlashes: boolean;
  touch: 'auto' | 'on' | 'off';
  quality: 'high' | 'low';
  playerName: string;
}

export interface LevelRecord {
  stars: number;
  best: number | null;
  mostBones: number;
}

export interface Profile {
  version: 1;
  coins: number;
  levels: Record<string, LevelRecord>;
  upgrades: Record<string, number>;
  ownedRiders: string[];
  ownedVehicles: string[];
  rider: string;
  vehicle: string;
  settings: Settings;
  stats: { runs: number; wins: number; bones: number };
}

