// Vehicle physics: a chassis with motor-driven wheels, built from a VehicleDef plus upgraded stats.

import { Box, Circle, WheelJoint, type Body, type World } from 'planck';
import type { VehicleDef } from '../content/vehicles';
import type { VehicleStats } from '../content/upgrades';
import type { Controls } from '../core/input';
import { PLAYER_GROUP, type Tag, type V } from '../core/types';

export class Vehicle {
  readonly chassis: Body;
  readonly wheels: Body[] = [];
  private readonly drives: { joint: WheelJoint; r: number }[] = [];
  readonly def: VehicleDef;
  readonly stats: VehicleStats;

  /** `ground` is the point on the ground to spawn above: the vehicle drops in just over it. */
  constructor(world: World, def: VehicleDef, stats: VehicleStats, ground: V) {
    this.def = def;
    this.stats = stats;
    const at = { x: ground.x, y: ground.y + wheelDepth(def) + SPAWN_GAP };
    // Slippery underside so a vehicle beached on a bump can slide off it instead of sticking.
    const fix = { density: def.density, friction: 0.25, restitution: 0.1, filterGroupIndex: PLAYER_GROUP };

    this.chassis = world.createBody({ type: 'dynamic', position: at, angularDamping: 1.2 });
    this.chassis.setUserData({ kind: 'chassis', color: def.color, z: 10 } satisfies Tag);
    for (const b of def.boxes) this.chassis.createFixture(new Box(b.hw, b.hh, b.c, b.a ?? 0), { ...fix, density: b.density ?? def.density });

    for (const w of def.wheels) {
      const pos = this.chassis.getWorldPoint(w.at);
      const wheel = world.createBody({ type: 'dynamic', position: pos, angularDamping: 0.2 });
      wheel.setUserData({ kind: 'wheel', color: '#2b2f36', z: 12 } satisfies Tag);
      wheel.createFixture(new Circle(w.r), { density: 90, friction: stats.wheelFriction, restitution: 0.1, filterGroupIndex: PLAYER_GROUP });
      const joint = world.createJoint(
        new WheelJoint(
          { enableMotor: w.drive, maxMotorTorque: 0, motorSpeed: 0, frequencyHz: def.suspensionHz, dampingRatio: 0.7 },
          this.chassis, wheel, pos, { x: 0, y: 1 },
        ),
      );
      this.wheels.push(wheel);
      if (joint && w.drive) this.drives.push({ joint, r: w.r });
    }
  }

  /** Applies controls. Controls stop working once the rider has fallen off. */
  drive(c: Controls, riderOn: boolean): void {
    const s = this.stats;
    // Motors work in wheel spin, so convert from ground speed / push for each wheel's size.
    let speed = 0; // m/s, positive = forward
    let force = 0; // N
    if (riderOn && c.gas) {
      speed = s.topSpeed;
      force = s.force;
    } else if (riderOn && c.brake) {
      // Brake hard, then reverse once nearly stopped.
      const forward = this.chassis.getLinearVelocity().x;
      speed = forward > 0.8 ? 0 : -s.topSpeed * 0.5;
      force = s.force * 1.3;
    } else {
      force = s.force * 0.04; // light rolling resistance
    }
    for (const { joint, r } of this.drives) {
      joint.setMotorSpeed(-speed / r); // negative spin rolls right
      joint.setMaxMotorTorque(force * r);
    }
    if (riderOn) {
      if (c.leanBack) this.chassis.applyTorque(s.lean, true);
      if (c.leanFwd) this.chassis.applyTorque(-s.lean, true);
    }
  }
}

const SPAWN_GAP = 0.16;

/** How far the lowest wheel reaches below the chassis origin. */
export function wheelDepth(def: VehicleDef): number {
  return Math.max(...def.wheels.map((w) => w.r - w.at.y));
}
