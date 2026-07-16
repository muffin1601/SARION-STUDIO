import { evaluateTrack } from "./KeyframeEngine";
import { overshootCurve } from "./PhysicsEngine";
import { evaluateEmitter, emitterPreset } from "./ParticleEngine";
import { composeLighting } from "./LightingEngine";
import type {
  AnimatableProperty,
  KeyframeTrack,
  LightSource,
  ParticleEmitterConfig,
  ParticleInstance,
  PhysicsBody,
} from "./types";

/**
 * A reusable animation graph: a keyframe track (scale/glow/blur/rotation/...)
 * plus an optional particle emitter and light sources, composed into one
 * named, evaluable unit — the mission's "compose scale + glow + blur +
 * rotation + particles + camera + lighting into reusable animation graphs"
 * (camera is composed one level up, by MotionEngine, since a camera move is
 * shared across a whole beat rather than owned by one layer's graph).
 */
export interface AnimationGraph {
  id: string;
  track: KeyframeTrack;
  particles?: ParticleEmitterConfig;
  lights?: LightSource[];
}

export interface ResolvedAnimation {
  properties: Partial<Record<AnimatableProperty, number>>;
  particles: ParticleInstance[];
  lightingCss: ReturnType<typeof composeLighting>;
}

export function evaluateGraph(
  graph: AnimationGraph,
  frame: number,
  fps: number,
  physics?: Partial<PhysicsBody>
): ResolvedAnimation {
  return {
    properties: evaluateTrack(graph.track, frame, fps, physics),
    particles: graph.particles ? evaluateEmitter(graph.particles, frame, fps) : [],
    lightingCss: graph.lights ? composeLighting(graph.lights, frame) : {},
  };
}

/**
 * Named, reusable graph builders — Disney-principle-informed defaults
 * (anticipation: a small negative pre-scale; overshoot: PhysicsEngine's
 * overshoot curve baked in as extra keyframes; ease in/out via bezier).
 * `durationFrames` and `seed` are the only per-call parameters; everything
 * else is the graph's fixed "personality".
 */
export function heroRevealGraph(durationFrames: number, seed: number, glowColor = "#3EA6FF"): AnimationGraph {
  const anticipationEnd = Math.round(durationFrames * 0.12);
  const overshootEnd = Math.round(durationFrames * 0.7);

  return {
    id: "heroReveal",
    track: {
      scale: [
        { frame: 0, value: 0.94, easing: "easeOut" }, // anticipation: slight pull-back before the pop
        { frame: anticipationEnd, value: 1.08, easing: "spring", spring: { damping: 7, stiffness: 260 } },
        { frame: overshootEnd, value: 1, easing: "ease" },
      ],
      opacity: [
        { frame: 0, value: 0 },
        { frame: anticipationEnd, value: 1, easing: "easeOut" },
      ],
      glow: [
        { frame: 0, value: 0 },
        { frame: anticipationEnd, value: 0.9, easing: "easeOut" },
        { frame: durationFrames, value: 0.5, easing: "ease" },
      ],
      positionY: [
        { frame: 0, value: 24 },
        { frame: anticipationEnd, value: -4, easing: "spring", spring: { damping: 10, stiffness: 220 } },
        { frame: overshootEnd, value: 0, easing: "ease" },
      ],
    },
    particles: emitterPreset("glow", seed, glowColor),
    lights: [{ type: "glow", color: glowColor, intensity: 0.8 }],
  };
}

export function dataPointPopGraph(durationFrames: number, seed: number): AnimationGraph {
  return {
    id: "dataPointPop",
    track: {
      scale: [
        { frame: 0, value: 0 },
        { frame: Math.round(durationFrames * 0.5), value: 1, easing: "physics" },
      ],
      opacity: [
        { frame: 0, value: 0 },
        { frame: Math.round(durationFrames * 0.2), value: 1 },
      ],
      shadow: [{ frame: 0, value: 0.2 }, { frame: durationFrames, value: 0.4 }],
    },
    particles: emitterPreset("spark", seed, "#00E5FF"),
  };
}

export function cinematicPushGraph(durationFrames: number, seed: number, accentColor = "#3EA6FF"): AnimationGraph {
  return {
    id: "cinematicPush",
    track: {
      scale: [
        { frame: 0, value: 1 },
        { frame: durationFrames, value: 1.06, easing: "ease" },
      ],
      brightness: [
        { frame: 0, value: 1 },
        { frame: Math.round(durationFrames * 0.3), value: 1.08, easing: "easeOut" },
        { frame: durationFrames, value: 1, easing: "ease" },
      ],
    },
    lights: [{ type: "gradient", color: accentColor, intensity: 0.5, x: 50, y: 40 }],
  };
}

/** Applies the deterministic PhysicsEngine overshoot curve on top of a plain 0-1 progress keyframe pair — a quick way to get a "bouncy settle" without hand-authoring spring keyframes. */
export function withOvershoot(fromValue: number, toValue: number, progress: number, overshootAmount = 0.15): number {
  const curve = overshootCurve(progress, overshootAmount);
  return fromValue + (toValue - fromValue) * curve;
}
