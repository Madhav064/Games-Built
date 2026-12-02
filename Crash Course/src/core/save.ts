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

function defaults(): Profile {
  return {
    version: 1,
    coins: 0,
    levels: {},
    upgrades: {},
    ownedRiders: ['rookie'],
    ownedVehicles: ['shopping-cart'],
    rider: 'rookie',
    vehicle: 'shopping-cart',
    settings: {
      sfxVolume: 0.8,
      musicVolume: 0.6,
      muted: false,
      shake: true,
      reduceFlashes: false,
      touch: 'auto',
      quality: 'high',
      playerName: 'You',
    },
    stats: { runs: 0, wins: 0, bones: 0 },
  };
}

function load(): Profile {
  const base = defaults();
  try {
    const raw = JSON.parse(localStorage.getItem(GAME.saveKey) ?? 'null') as Partial<Profile> | null;
    if (!raw || raw.version !== 1) return base;
    const settings = { ...base.settings, ...raw.settings };
    // Saves from before audio had on/off placeholders instead of volumes.
    const old = raw.settings as { sound?: boolean; music?: boolean } | undefined;
    if (old?.sound === false && raw.settings?.sfxVolume === undefined) settings.sfxVolume = 0;
    if (old?.music === false && raw.settings?.musicVolume === undefined) settings.musicVolume = 0;
    delete (settings as { sound?: boolean }).sound;
    delete (settings as { music?: boolean }).music;
    return { ...base, ...raw, settings, stats: { ...base.stats, ...raw.stats } };
  } catch {
    return base;
  }
}

export const profile: Profile = load();

export function save(): void {
  try { localStorage.setItem(GAME.saveKey, JSON.stringify(profile)); } catch { /* storage blocked */ }
}

export function levelRecord(id: string): LevelRecord {
  return profile.levels[id] ?? { stars: 0, best: null, mostBones: 0 };
}

/** Wipes progress, coins and unlocks but keeps settings. */
export function resetProgress(): void {
  const keep = profile.settings;
  Object.assign(profile, defaults(), { settings: keep });
  save();
}
