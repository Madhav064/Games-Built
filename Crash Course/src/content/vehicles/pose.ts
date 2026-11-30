// Builds a rider's seated pose from a few targets (hip, lean, where the feet and hands go), using
// the same limb lengths for every vehicle so the rider keeps their proportions whatever they ride.

import type { Pose, V } from '../../core/types';

/** Standard limb lengths in metres. The rider's physics bodies are sized from the pose. */
export const LIMBS = { torso: 0.6, thigh: 0.46, shin: 0.43, upperArm: 0.31, forearm: 0.33 };

export interface SeatTargets {
  /** Hip joint, in the vehicle's local frame (metres, y up, +x forward). */
  hip: V;
  /** Torso lean in radians: 0 = upright, positive = leaning forward. */
  lean: number;
  /** Where the feet rest and the hands hold. Pulled in if out of reach. */
  foot: V;
  hand: V;
}

export function seatedPose(t: SeatTargets): Pose {
  const shoulder = { x: t.hip.x + Math.sin(t.lean) * LIMBS.torso, y: t.hip.y + Math.cos(t.lean) * LIMBS.torso };
  const [knee, ankle] = solve(t.hip, t.foot, LIMBS.thigh, LIMBS.shin, 1); // knees bend up and forward
  const [elbow, hand] = solve(shoulder, t.hand, LIMBS.upperArm, LIMBS.forearm, -1); // elbows bend down and back
  return { hip: t.hip, knee, ankle, shoulder, elbow, hand };
}

/** Two-bone IK: returns the middle joint and the (possibly pulled-in) end point. */
function solve(a: V, target: V, l1: number, l2: number, bend: 1 | -1): [V, V] {
  const dx = target.x - a.x, dy = target.y - a.y;
  const raw = Math.hypot(dx, dy) || 1e-6;
  const ux = dx / raw, uy = dy / raw;
  const d = Math.max(Math.abs(l1 - l2) + 0.02, Math.min(l1 + l2 - 0.02, raw));
  const end = { x: a.x + ux * d, y: a.y + uy * d };
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - along * along)) * bend;
  return [{ x: a.x + ux * along - uy * h, y: a.y + uy * along + ux * h }, end];
}
