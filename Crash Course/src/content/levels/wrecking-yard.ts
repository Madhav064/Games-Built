// Stage: wrecking-yard

import { Turtle } from '../../world/terrain';
import type { LevelDef, Obj } from '../../world/level-types';

export function wreckingYard(): LevelDef {
  const g = new Turtle(-15, 0);
  const o: Obj[] = [];
  g.flat(42);
  o.push({ t: 'pendulum', x: 6, y: 0, len: 4.4, r: 0.55, swing: 1.0, period: 3, phase: 0 });
  o.push({ t: 'pendulum', x: 20, y: 0, len: 4.4, r: 0.55, swing: 1.0, period: 3, phase: Math.PI });
  o.push({ t: 'seesaw', ...g.at(0), len: 8 });
  g.flat(10);
  g.bumps(10, 3, 0.4);
  g.slope(12, 3.2);
  g.gap(4.5);
  g.slope(10, -2.4);
  g.flat(10);
  o.push({ t: 'pendulum', ...g.at(-3), len: 4.4, r: 0.6, swing: 1.2, period: 2.6, phase: 1 });
  g.flat(4);
  o.push({ t: 'crate', ...g.at(2), w: 1, h: 1, light: true }, { t: 'crate', ...g.at(2.2), y: g.y + 1, w: 1, h: 1, light: true });
  g.flat(24);
  const finishX = g.x - 8;
  g.flat(30);
  return { id: 'wrecking-yard', name: 'Wrecking Yard', ground: g.lines, objects: o, start: { x: -6, y: 0 }, finishX, stars: [31, 42], theme: 'overcast', music: 'scrap-heap' };
}

