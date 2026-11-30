// Level data format. Each stage in content/levels/ builds one of these.

import type { V } from '../core/types';

export type Obj =
  | { t: 'crate'; x: number; y: number; w: number; h: number; light?: boolean }
  | { t: 'ramp'; x: number; y: number; w: number; h: number; flip?: boolean }
  | { t: 'block'; x: number; y: number; w: number; h: number }
  | { t: 'bouncer'; x: number; y: number; w: number }
  /** Wrecking ball on a scripted swing (kinematic, so hits don't stop it). y = ground height under the anchor. */
  | { t: 'pendulum'; x: number; y: number; len: number; r: number; swing: number; period: number; phase: number }
  | { t: 'seesaw'; x: number; y: number; len: number };

export interface LevelDef {
  /** Stable id used for saves and leaderboards. Never change it once shipped. */
  id: string;
  name: string;
  ground: V[][];
  objects: Obj[];
  /** Ground point the vehicle spawns above. */
  start: V;
  finishX: number;
  /** Seconds needed for 3 stars and 2 stars. Finishing at all is 1 star. */
  stars: [number, number];
  /** Background look. */
  theme: 'day' | 'sunset' | 'overcast';
  /** Soundtrack (see audio/tracks.ts). */
  music: 'aisle-rush' | 'scrap-heap';
}
