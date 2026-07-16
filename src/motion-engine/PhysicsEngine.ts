import type { PhysicsBody, Vector3 } from "./types";

/**
 * Closed-form (not iterative-simulation) physics — every function takes an
 * elapsed time `t` (seconds) and returns the exact state at that instant, so
 * it stays a pure function of frame/fps and is safe to call from any frame
 * in any order (required for Remotion's out-of-order/parallel rendering).
 */

/** Velocity at time t under exponential drag decay (drag is a 0-1 per-second retention factor). */
export function velocityAtTime(initialVelocity: Vector3, drag: number, t: number): Vector3 {
  const retained = Math.pow(Math.max(0, Math.min(1, 1 - drag)), t);
  return { x: initialVelocity.x * retained, y: initialVelocity.y * retained, z: initialVelocity.z * retained };
}

/** Position offset at time t for a body under initial velocity + drag + gravity — the analytic integral of velocityAtTime plus 1/2 g t^2. */
export function positionAtTime(body: PhysicsBody, t: number): Vector3 {
  const k = Math.max(1e-4, body.drag); // avoid div-by-zero; drag=0 degrades to straight-line motion below
  const dragFactor = body.drag > 0 ? (1 - Math.pow(1 - k, t)) / k : t;

  return {
    x: body.velocity.x * dragFactor,
    y: body.velocity.y * dragFactor + 0.5 * body.gravity * t * t,
    z: body.velocity.z * dragFactor,
  };
}

/**
 * Deterministic decaying bounce height (0 = ground) for a ball dropped from
 * `dropHeight` with restitution `elasticity` — each bounce's peak height
 * shrinks by elasticity^2 per Disney-style "loses energy each bounce" feel.
 * Used for coin/dollar-bill/confetti particle landings and CTA button pops.
 */
export function bounceHeight(t: number, dropHeight: number, elasticity: number, gravity = 1400): number {
  if (t <= 0) return dropHeight;
  const restitution = Math.max(0, Math.min(0.95, elasticity));

  // Segment 0 is the initial fall FROM REST at dropHeight — not symmetric
  // (there's no upward half), so it gets its own formula. Every segment
  // after that is a symmetric launch-apex-fall bounce, whose apex height is
  // the previous apex scaled by restitution^2 (energy loss per bounce).
  let apexHeight = dropHeight;
  let segmentStart = 0;
  let segmentDuration = Math.sqrt((2 * apexHeight) / gravity); // time to fall from rest
  let isFirstFall = true;

  for (let i = 0; i < 12; i++) {
    if (t <= segmentStart + segmentDuration) {
      const localT = t - segmentStart;
      if (isFirstFall) {
        return Math.max(0, apexHeight - 0.5 * gravity * localT * localT);
      }
      const apex = segmentDuration / 2;
      return Math.max(0, apexHeight - 0.5 * gravity * Math.pow(localT - apex, 2));
    }
    segmentStart += segmentDuration;
    apexHeight *= restitution * restitution;
    if (apexHeight < 0.5) return 0;
    segmentDuration = Math.sqrt((8 * apexHeight) / gravity); // full symmetric up+down parabola
    isFirstFall = false;
  }
  return 0;
}

/** Overshoot-then-settle scale curve (0->1 progress in, returns a scale multiplier that overshoots past 1 and eases back). */
export function overshootCurve(progress: number, overshootAmount = 0.15): number {
  const p = Math.max(0, Math.min(1, progress));
  if (p >= 1) return 1;
  // decaying sine on top of a fast ease-out approach — a physically plausible "settle"
  const approach = 1 - Math.pow(1 - p, 3);
  const wobble = Math.sin(p * Math.PI * 2.2) * overshootAmount * (1 - p);
  return approach + wobble;
}

/** Momentum-preserving collision response between two bodies (1D, along the collision normal) — elastic-inelastic blend via combined elasticity. */
export function resolveCollision(
  a: { mass: number; velocity: number },
  b: { mass: number; velocity: number },
  elasticity: number
): { a: number; b: number } {
  const totalMass = a.mass + b.mass;
  if (totalMass <= 0) return { a: a.velocity, b: b.velocity };

  const elasticVA = ((a.mass - b.mass) * a.velocity + 2 * b.mass * b.velocity) / totalMass;
  const elasticVB = ((b.mass - a.mass) * b.velocity + 2 * a.mass * a.velocity) / totalMass;
  const inelasticV = (a.mass * a.velocity + b.mass * b.velocity) / totalMass;

  const e = Math.max(0, Math.min(1, elasticity));
  return {
    a: inelasticV + (elasticVA - inelasticV) * e,
    b: inelasticV + (elasticVB - inelasticV) * e,
  };
}
