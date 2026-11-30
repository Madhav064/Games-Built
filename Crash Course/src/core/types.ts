// Shared types used across physics, rules and rendering.

export type Kind =
  | 'rider'
  | 'chassis'
  | 'wheel'
  | 'ground'
  | 'crate'
  | 'static'
  | 'bouncer'
  | 'ball'
  | 'plank'
  | 'anchor';

/** Stored as each physics body's user data so physics, rules and rendering agree on what a body is. */
export interface Tag {
  kind: Kind;
  /** Rider part name (head, torso, thighF...) or obstacle detail (ramp, block, pivot). */
  part?: string;
  color: string;
  /** Draw order: lower first. */
  z: number;
}

export interface V { x: number; y: number }

/** Seated rider pose in a vehicle's local space. Each vehicle supplies its own. */
export interface Pose {
  hip: V;
  knee: V;
  ankle: V;
  shoulder: V;
  elbow: V;
  hand: V;
}

/** Every rider/vehicle fixture shares this negative group so they never collide with each other. */
export const PLAYER_GROUP = -1;
