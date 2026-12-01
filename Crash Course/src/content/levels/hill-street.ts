// Stage: hill-street

import { Turtle } from '../../world/terrain';
import type { LevelDef, Obj } from '../../world/level-types';

export function hillStreet(): LevelDef {
  const g = new Turtle(-15, 0);
  const o: Obj[] = [];
  g.flat(22);
  g.hills(30, 3, 1.2);
  g.flat(5);
  g.stepsDown(4, 2.2, 0.35);
  g.flat(4);
  g.slope(0.4, -1.8); // ledge drop
  g.flat(10);
  o.push({ t: 'bouncer', ...g.at(-4), w: 3.5 }); // jump pad launches you over the wall
  g.flat(3);
  o.push({ t: 'block', ...g.at(0), w: 1.4, h: 1.6 });
  g.flat(20);
  g.slope(16, 4);
  g.flat(6);
  o.push({ t: 'ramp', ...g.at(-3.5), w: 3.5, h: 0.9 }); // kicker over the gap
  g.gap(5);
  g.flat(6);
  g.slope(8, -1.5);
  const s = g.at(6);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3 - row; col++) {
      o.push({ t: 'crate', x: s.x + col * 0.85 + row * 0.42, y: s.y + row * 0.8, w: 0.8, h: 0.8, light: true });
    }
  }
  g.flat(28);
  const finishX = g.x - 6;
  g.flat(30);
  return { id: 'hill-street', name: 'Hill Street', ground: g.lines, objects: o, start: { x: -6, y: 0 }, finishX, stars: [21, 30], theme: 'sunset', music: 'aisle-rush' };
}
