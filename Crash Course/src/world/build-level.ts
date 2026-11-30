// Turns a LevelDef into physics bodies: ground chains and obstacles (crates, ramps, blocks,
// jump pads, scripted wrecking balls, seesaws).

import { Box, Chain, Circle, Polygon, RevoluteJoint, type Body, type World } from 'planck';
import type { Tag, V } from '../core/types';
import type { LevelDef } from './level-types';

export interface BuiltLevel {
  def: LevelDef;
  killY: number;
  /** Pendulum ropes to draw: static anchor point + swinging ball. */
  ropes: { anchor: V; ball: Body }[];
  /** Moves scripted obstacles; call once per physics step before world.step. */
  update(time: number, dt: number): void;
}

const tag = (t: Tag) => t;
/** Height of a wrecking ball's lowest point above the ground. */
const BALL_CLEARANCE = 1.35;

export function buildLevel(world: World, def: LevelDef): BuiltLevel {
  const ground = world.createBody({ type: 'static' });
  ground.setUserData(tag({ kind: 'ground', color: '#6bbf59', z: 0 }));
  let minY = Infinity;
  for (const line of def.ground) {
    ground.createFixture(new Chain(line, false), { friction: 0.9 });
    for (const p of line) minY = Math.min(minY, p.y);
  }

}
