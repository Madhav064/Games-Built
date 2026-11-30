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

export class Rider {
  readonly parts = new Map<string, Body>();
  readonly joints: BodyJoint[] = [];
  readonly grips: Grip[] = [];
  readonly geo = new Map<string, PartGeo>();
  readonly bones = new Map<string, Bone>();
  head!: Body;
  torso!: Body;
  knockedOut = false;
  readonly look: RiderLook;
  private world: World;
  /** Rider's grip strength: multiplies every grip's break force. */
  private readonly gripScale: number;

  constructor(world: World, vehicle: Body, pose: Pose, look: RiderLook, gripScale = 1) {
    this.world = world;
    this.gripScale = gripScale;
    this.look = look;
    const { skin: SKIN, skinBack: SKIN_BACK, shirt: SHIRT, shirtBack: SHIRT_BACK, pants: PANTS, pantsBack: PANTS_BACK } = look;
    const w = (p: V): V => vehicle.getWorldPoint(p);
    const hip = w(pose.hip), knee = w(pose.knee), ankle = w(pose.ankle);
    const shoulder = w(pose.shoulder), elbow = w(pose.elbow), hand = w(pose.hand);

    // Torso runs hip -> shoulder; head sits above the shoulder line.
    this.torso = this.limb('torso', hip, shoulder, 0.14, SHIRT, 20);
    const up = norm(sub(shoulder, hip));
    const neck = add(shoulder, mul(up, 0.07));
    const headPos = add(shoulder, mul(up, 0.24));
    this.head = this.makeBody('head', headPos, vehicle.getAngle(), SKIN, 34); // in front of the arms
    this.head.createFixture(new Circle(0.15), this.fix());
    this.geo.set('head', { len: 0, half: 0.15 });

    // Back limbs (drawn behind the vehicle) and front limbs.
    for (const side of ['B', 'F'] as const) {
      const back = side === 'B';
      const zArm = back ? 5 : 30;
      const zLeg = back ? 6 : 28;
      const upperArm = this.limb('upperArm' + side, shoulder, elbow, 0.055, back ? SHIRT_BACK : SHIRT, zArm);
      const lowerArm = this.limb('lowerArm' + side, elbow, hand, 0.05, back ? SKIN_BACK : SKIN, zArm + 1);
      const thigh = this.limb('thigh' + side, hip, knee, 0.08, back ? PANTS_BACK : PANTS, zLeg);
      const shin = this.limb('shin' + side, knee, ankle, 0.065, back ? PANTS_BACK : PANTS, zLeg + 1);

      this.link('shoulder' + side, this.torso, upperArm, shoulder, -2.6, 2.6, true);
      this.link('elbow' + side, upperArm, lowerArm, elbow, -2.4, 0.3, true);
      this.link('hip' + side, this.torso, thigh, hip, -1.6, 1.3, true);
      this.link('knee' + side, thigh, shin, knee, -0.4, 2.3, true);

      this.grip(back ? 'handB' : 'handF', lowerArm, vehicle, hand, 4500);
      this.grip(back ? 'footB' : 'footF', shin, vehicle, ankle, 8000);
    }
    this.link('neck', this.torso, this.head, neck, -0.7, 0.7, false);

    // The seat is a weld so the rider keeps their posture until thrown out.
    const seat = world.createJoint(new WeldJoint({}, vehicle, this.torso, hip));
    if (seat) this.grips.push({ joint: seat, name: 'seat', breakForce: 26000 * gripScale, broken: false, peak: 0 });
  }

  get attached(): boolean {
    return !this.grips.find((g) => g.name === 'seat')!.broken;
  }

  /** Breaks a grip; losing the seat lets go of everything. */
  breakGrip(g: Grip): void {
    if (g.broken) return;
    g.broken = true;
    this.world.destroyJoint(g.joint);
    if (g.name === 'seat') for (const o of this.grips) if (!o.broken) this.breakGrip(o);
  }

}
