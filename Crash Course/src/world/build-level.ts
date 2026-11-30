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

  const ropes: BuiltLevel['ropes'] = [];
  const movers: ((t: number, dt: number) => void)[] = [];
  for (const ob of def.objects) {
    switch (ob.t) {
      case 'crate': {
        const b = world.createBody({ type: 'dynamic', position: { x: ob.x + ob.w / 2, y: ob.y + ob.h / 2 } });
        b.setUserData(tag({ kind: 'crate', color: '#c8924a', z: 3 }));
        b.createFixture(new Box(ob.w / 2, ob.h / 2), { density: ob.light ? 18 : 60, friction: 0.7 });
        break;
      }
      case 'ramp': {
        const b = world.createBody({ type: 'static' });
        b.setUserData(tag({ kind: 'static', part: 'ramp', color: '#8d99a6', z: 2 }));
        const pts = ob.flip
          ? [{ x: ob.x, y: ob.y }, { x: ob.x + ob.w, y: ob.y }, { x: ob.x, y: ob.y + ob.h }]
          : [{ x: ob.x, y: ob.y }, { x: ob.x + ob.w, y: ob.y }, { x: ob.x + ob.w, y: ob.y + ob.h }];
        b.createFixture(new Polygon(pts), { friction: 0.8 });
        break;
      }
      case 'block': {
        const b = world.createBody({ type: 'static', position: { x: ob.x + ob.w / 2, y: ob.y + ob.h / 2 } });
        b.setUserData(tag({ kind: 'static', part: 'block', color: '#8d99a6', z: 2 }));
        b.createFixture(new Box(ob.w / 2, ob.h / 2), { friction: 0.8 });
        break;
      }
      case 'bouncer': {
        const b = world.createBody({ type: 'static', position: { x: ob.x + ob.w / 2, y: ob.y + 0.12 } });
        b.setUserData(tag({ kind: 'bouncer', color: '#3ecf8e', z: 2 }));
        b.createFixture(new Box(ob.w / 2, 0.12), { friction: 0.8 });
        break;
      }
      case 'pendulum': {
        // Ball's lowest point clears the cart but meets the rider's head: time your run.
        const ay = ob.y + BALL_CLEARANCE + ob.r + ob.len;
        const anchor = { x: ob.x, y: ay };
        const place = (t: number) => {
          const a = ob.swing * Math.sin((t / ob.period) * Math.PI * 2 + ob.phase);
          return { x: anchor.x + Math.sin(a) * ob.len, y: anchor.y - Math.cos(a) * ob.len };
        };
        const ball = world.createBody({ type: 'kinematic', position: place(0) });
        ball.setUserData(tag({ kind: 'ball', color: '#4a4f57', z: 4 }));
        ball.createFixture(new Circle(ob.r), { friction: 0.4, restitution: 0.3 });
        ropes.push({ anchor, ball });
        movers.push((t, dt) => {
          const target = place(t + dt);
          const p = ball.getPosition();
          ball.setLinearVelocity({ x: (target.x - p.x) / dt, y: (target.y - p.y) / dt });
        });
        break;
      }
      case 'seesaw': {
        const h = 0.8;
        const pivot = world.createBody({ type: 'static' });
        pivot.setUserData(tag({ kind: 'static', part: 'pivot', color: '#8d99a6', z: 2 }));
        pivot.createFixture(new Polygon([
          { x: ob.x - 0.6, y: ob.y }, { x: ob.x + 0.6, y: ob.y }, { x: ob.x, y: ob.y + h },
        ]), { friction: 0.8 });
        const tilt = Math.asin(h / (ob.len / 2));
        const plank = world.createBody({ type: 'dynamic', position: { x: ob.x, y: ob.y + h }, angle: tilt });
        plank.setUserData(tag({ kind: 'plank', color: '#b07a3c', z: 3 }));
        plank.createFixture(new Box(ob.len / 2, 0.1), { density: 50, friction: 0.9 });
        world.createJoint(new RevoluteJoint({}, pivot, plank, { x: ob.x, y: ob.y + h }));
        break;
      }
    }
  }
  return { def, killY: minY - 6, ropes, update: (t, dt) => { for (const m of movers) m(t, dt); } };
}
