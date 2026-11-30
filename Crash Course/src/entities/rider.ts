// Ragdoll rider: 10 jointed body parts, held to the vehicle by breakable grips.
// Each part is one bone. A hard hit fractures it (X-ray flash, limb goes limp, no blood);
// a much harder hit pops the limb off (cartoon "poof"); a hard head hit knocks the rider out.

import { Box, Circle, RevoluteJoint, WeldJoint, type Body, type Joint, type World } from 'planck';
import type { RiderLook } from '../content/riders';
import { PLAYER_GROUP, type Pose, type Tag, type V } from '../core/types';

const DENSITY = 100; // ~72 kg rider
/** Bone names shown in the X-ray flash. */
export const BONE_NAMES: Record<string, string> = {
  head: 'Skull',
  torso: 'Ribs',
  upperArmF: 'Right Arm',
  upperArmB: 'Left Arm',
  lowerArmF: 'Right Forearm',
  lowerArmB: 'Left Forearm',
  thighF: 'Right Femur',
  thighB: 'Left Femur',
  shinF: 'Right Shin',
  shinB: 'Left Shin',
};

export interface Bone {
  broken: boolean;
  /** Where along the bone it cracked, -0.5..0.5 of its length. */
  crackAt: number;
  /** Time (game seconds) it broke, for effects. */
  brokeAt: number;
}

/** Limb geometry in the body's local frame: the bone runs from x=-len/2 to x=+len/2. */
export interface PartGeo { len: number; half: number }

export interface BodyJoint {
  joint: RevoluteJoint;
  name: string;
  /** The limb that flies off if this joint pops. */
  child: Body;
  canPop: boolean;
  popped: boolean;
  /** Highest force seen (N), for tuning. */
  peak: number;
}

export interface Grip {
  joint: Joint;
  name: 'seat' | 'handF' | 'handB' | 'footF' | 'footB';
  breakForce: number;
  broken: boolean;
  peak: number;
}

