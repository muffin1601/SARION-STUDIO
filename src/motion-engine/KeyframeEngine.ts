import type { AnimatableProperty, EasingType, Keyframe, KeyframeTrack, PhysicsBody } from "./types";

/** Cubic bezier evaluator (De Casteljau on the Y axis, X solved by binary search on t). */
function cubicBezier(t: number, p1x: number, p1y: number, p2x: number, p2y: number): number {
  const cx = 3 * p1x;
  const bx = 3 * (p2x - p1x) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * p1y;
  const by = 3 * (p2y - p1y) - cy;
  const ay = 1 - cy - by;

  const sampleX = (u: number) => ((ax * u + bx) * u + cx) * u;
  const sampleY = (u: number) => ((ay * u + by) * u + cy) * u;

  let u = t;
  for (let i = 0; i < 8; i++) {
    const x = sampleX(u) - t;
    if (Math.abs(x) < 1e-5) break;
    const derivative = (3 * ax * u + 2 * bx) * u + cx;
    if (Math.abs(derivative) < 1e-6) break;
    u -= x / derivative;
  }
  return sampleY(Math.max(0, Math.min(1, u)));
}

/** Spring position at time t (seconds) for a critically-tunable damped spring, closed-form-ish via simulation steps small enough to be deterministic and stable. */
function springValue(t: number, damping: number, stiffness: number, mass = 1): number {
  if (t <= 0) return 0;
  const w0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    const envelope = Math.exp(-zeta * w0 * t);
    return 1 - envelope * (Math.cos(wd * t) + (zeta * w0 / wd) * Math.sin(wd * t));
  }
  // over-damped / critically damped fallback
  const envelope = Math.exp(-w0 * t);
  return 1 - envelope * (1 + w0 * t);
}

function elasticValue(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const p = 0.35;
  return Math.pow(2, -10 * t) * Math.sin(((t - p / 4) * (2 * Math.PI)) / p) + 1;
}

function applyEasing(t: number, easing: EasingType, kf: Keyframe): number {
  const clamped = Math.max(0, Math.min(1, t));
  switch (easing) {
    case "linear":
      return clamped;
    case "easeIn":
      return clamped * clamped;
    case "easeOut":
      return 1 - (1 - clamped) * (1 - clamped);
    case "ease":
      return cubicBezier(clamped, 0.25, 0.1, 0.25, 1);
    case "bezier": {
      const [p1x, p1y, p2x, p2y] = kf.bezier ?? [0.42, 0, 0.58, 1];
      return cubicBezier(clamped, p1x, p1y, p2x, p2y);
    }
    case "elastic":
      return elasticValue(clamped);
    case "spring":
    case "physics":
      // spring/physics progress is time-based, not 0-1 normalized the same way —
      // handled specially in evaluateTrack, this branch is a safe fallback.
      return clamped;
    default:
      return clamped;
  }
}

/**
 * Evaluates a single property's keyframe list at an arbitrary frame, holding
 * before the first keyframe and after the last, and interpolating (with the
 * requested easing) between the two keyframes that bracket `frame`.
 */
export function evaluateKeyframes(keyframes: Keyframe[], frame: number, fps: number, physics?: Partial<PhysicsBody>): number {
  if (keyframes.length === 0) return 0;
  const sorted = [...keyframes].sort((a, b) => a.frame - b.frame);

  if (frame <= sorted[0].frame) return sorted[0].value;
  if (frame >= sorted[sorted.length - 1].frame) return sorted[sorted.length - 1].value;

  let lower = sorted[0];
  let upper = sorted[sorted.length - 1];
  for (let i = 0; i < sorted.length - 1; i++) {
    if (frame >= sorted[i].frame && frame <= sorted[i + 1].frame) {
      lower = sorted[i];
      upper = sorted[i + 1];
      break;
    }
  }

  const span = upper.frame - lower.frame;
  if (span <= 0) return upper.value;
  const t = (frame - lower.frame) / span;
  const easing = upper.easing ?? "ease";

  if (easing === "spring") {
    const seconds = (frame - lower.frame) / fps;
    const { damping, stiffness, mass } = upper.spring ?? { damping: 12, stiffness: 200, mass: 1 };
    const progress = springValue(seconds, damping, stiffness, mass ?? 1);
    return lower.value + (upper.value - lower.value) * progress;
  }
  if (easing === "physics") {
    // treat as a critically-damped spring with high stiffness — a physically
    // plausible settle curve without a full simulation loop. `physics` (from
    // an Inspector-editable PhysicsBody override) maps mass directly, and
    // drag/gravity into damping/stiffness — undefined falls back to the
    // original fixed constants, so every pre-existing caller is unaffected.
    const seconds = (frame - lower.frame) / fps;
    const mass = physics?.mass ?? 1;
    const damping = physics?.drag !== undefined ? 10 + physics.drag * 40 : 20;
    const stiffness = physics?.gravity !== undefined ? 150 + physics.gravity * 0.3 : 300;
    const progress = springValue(seconds, damping, stiffness, mass);
    return lower.value + (upper.value - lower.value) * progress;
  }

  const eased = applyEasing(t, easing, upper);
  return lower.value + (upper.value - lower.value) * eased;
}

/** Evaluates every property in a KeyframeTrack at once — the primary entry point AnimationComposer/MotionEngine use. */
export function evaluateTrack(
  track: KeyframeTrack,
  frame: number,
  fps: number,
  physics?: Partial<PhysicsBody>
): Partial<Record<AnimatableProperty, number>> {
  const result: Partial<Record<AnimatableProperty, number>> = {};
  for (const key of Object.keys(track) as AnimatableProperty[]) {
    const kfs = track[key];
    if (kfs && kfs.length) result[key] = evaluateKeyframes(kfs, frame, fps, physics);
  }
  return result;
}
