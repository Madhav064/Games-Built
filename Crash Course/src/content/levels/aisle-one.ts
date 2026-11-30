// Stage: aisle-one

import { Turtle } from '../../world/terrain';
import type { LevelDef, Obj } from '../../world/level-types';

export function aisleOne(): LevelDef {
  const g = new Turtle(-15, 0);
  const o: Obj[] = [];
  g.flat(25);
  o.push({ t: 'crate', x: 4, y: 0, w: 0.7, h: 0.7 });
  g.bumps(16, 4, 0.35);
  g.flat(8);
  o.push({ t: 'ramp', ...g.at(-5), w: 5, h: 1.3 });
  g.gap(3.5);
  g.flat(10);
  g.slope(14, 3);
  g.flat(6);
  g.slope(10, -3);
  const s = g.at(6);
  o.push(
    { t: 'crate', x: s.x, y: s.y, w: 0.8, h: 0.8, light: true },
    { t: 'crate', x: s.x + 0.85, y: s.y, w: 0.8, h: 0.8, light: true },
    { t: 'crate', x: s.x + 0.42, y: s.y + 0.8, w: 0.8, h: 0.8, light: true },
  );
  g.flat(32);
  const finishX = g.x - 8;
  g.flat(30);
  return { id: 'aisle-one', name: 'Aisle One', ground: g.lines, objects: o, start: { x: -6, y: 0 }, finishX, stars: [18, 26], theme: 'day', music: 'aisle-rush' };
}
