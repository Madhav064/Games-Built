// End-of-run rewards and record keeping.

import { ECONOMY } from '../config';
import { levelRecord, profile, save } from '../core/save';
import type { Run } from './run';

export interface RunResult {
  won: boolean;
  stars: number;
  time: number;
  bones: number;
  coins: { finish: number; stars: number; bones: number; total: number };
  newBest: boolean;
  /** Stars before this run, to animate only the new ones. */
  prevStars: number;
  best: number | null;
}

/** Pays out coins, updates the stage record and stats, saves. Call once per finished run. */
export function settleRun(run: Run): RunResult {
  const won = run.state === 'won';
  const bones = run.rider.brokenCount;
  const rec = levelRecord(run.def.id);
  const prevStars = rec.stars;
  const coins = {
    finish: won ? ECONOMY.finishBase : 0,
    stars: won ? run.stars * ECONOMY.perStar : 0,
    bones: Math.min(ECONOMY.boneCap, bones * ECONOMY.perBone),
    total: 0,
  };
  coins.total = coins.finish + coins.stars + coins.bones;

  let newBest = false;
  if (won) {
    newBest = rec.best === null || run.time < rec.best;
    rec.stars = Math.max(rec.stars, run.stars);
    if (newBest) rec.best = run.time;
    profile.stats.wins++;
  }
  rec.mostBones = Math.max(rec.mostBones, bones);
  profile.levels[run.def.id] = rec;
  profile.coins += coins.total;
  profile.stats.runs++;
  profile.stats.bones += bones;
  save();
  return { won, stars: won ? run.stars : 0, time: run.time, bones, coins, newBest, prevStars, best: rec.best };
}
