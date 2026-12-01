// Autopilot: drives like a decent player. Used for the menu's background demo and the dev play-test bot.

import type { Controls } from '../core/input';
import type { Run } from './run';

/** smart = leans to keep level and times wrecking balls; false = just holds gas. */
export function autopilot(run: Run, smart = true): Controls {
  const { vehicle, rider, level } = run;
  const a = vehicle.chassis.getAngle() + vehicle.chassis.getAngularVelocity() * 0.25;
  const tx = rider.torso.getPosition().x;
  // Wait short of a wrecking ball's swing, go just after it passes.
  const danger = smart && level.ropes.some((r) => {
    const ahead = r.anchor.x - tx;
    if (ahead < 0.8 || ahead > 8) return false; // once underneath, keep going
    const b = r.ball.getPosition();
    const justPassed = r.ball.getLinearVelocity().x > 0 && b.x > r.anchor.x + 0.3;
    return !justPassed;
  });
  // Brake to wait, but don't let the brake turn into reversing once stopped.
  const rolling = vehicle.chassis.getLinearVelocity().x > 0.5;
  return {
    gas: !danger,
    brake: danger && rolling,
    leanFwd: smart && a > 0.25,
    leanBack: smart && a < -0.25,
  };
}
