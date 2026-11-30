// What a vehicle is made of: physics shape, handling, the rider's seated pose, and its own artwork.

import type { Pose, V } from '../../core/types';

export interface WheelStyle {
  kind: 'disc' | 'caster' | 'spoke' | 'tread';
  tire: string;
  hub: string;
}

export interface VehicleDef {
  id: string;
  name: string;
  blurb: string;
  /** Coins to unlock. 0 = owned from the start. */
  price: number;
  /** Chassis pieces as boxes in local space: centre, half sizes, angle. */
  boxes: { c: V; hw: number; hh: number; a?: number; density?: number }[];
  wheels: { at: V; r: number; drive: boolean }[];
  pose: Pose;
  color: string;
  density: number;
  /** Base handling, before upgrades. Top speed (m/s) and push per driven wheel (N). */
  topSpeed: number;
  force: number;
  /** Torque applied to the chassis when leaning. */
  lean: number;
  wheelFriction: number;
  suspensionHz: number;
  /** Highest point of the artwork if it pokes above the physics boxes (e.g. a flag), so shop pictures fit it. */
  artTop?: number;
  /** How the wheels look (drawn by render/wheel-art.ts). */
  wheelStyle: WheelStyle;
  /** Which live vehicle sound it makes, and what its body sounds like when it hits things. */
  sound: { engine: 'cart' | 'chair' | 'scooter' | 'mower'; body: 'metal' | 'plastic' };
  /**
   * Draws the chassis in its local frame (metres, y up). Wheels are drawn separately; `hubs` are the wheel
   * centres right now in the same frame (they move with the suspension), for forks and fenders.
   */
  draw(ctx: CanvasRenderingContext2D, hubs: V[]): void;
}
