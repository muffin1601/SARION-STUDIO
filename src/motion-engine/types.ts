/**
 * Motion Engine — pure, deterministic computation only. Every function here
 * must be a pure function of (frame, fps, config) — no Math.random(),
 * Date.now(), or new Date() — because these modules run per-frame inside
 * Remotion's render (browser bundle, must be Node-free) AND get called from
 * Node-side tests/tools. That determinism constraint is why ParticleEngine
 * seeds from an index instead of randomness, matching the pattern already
 * used by the Phase-1 SHORTS project's ParticleBurst component.
 *
 * Division of responsibility (per the mission): the Story Engine decides
 * WHAT should happen (a beat's camera type, motion intensity, pace, focus
 * target); the Motion Engine decides HOW it moves (the actual keyframes,
 * easing curves, particle positions, lighting values); the renderer just
 * reads the resulting numbers and draws them — nothing in this folder
 * imports React or Remotion, and nothing in `src/remotion/*` (existing,
 * unmodified) is required to change for this engine to exist.
 */

export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export function vec3(x = 0, y = 0, z = 0): Vector3 {
  return { x, y, z };
}

// ---- Keyframes -------------------------------------------------------

export type EasingType = "linear" | "ease" | "easeIn" | "easeOut" | "bezier" | "spring" | "elastic" | "physics";

export interface SpringParams {
  damping: number;
  stiffness: number;
  mass?: number;
}

export interface Keyframe<T = number> {
  frame: number;
  value: T;
  easing?: EasingType;
  bezier?: [number, number, number, number]; // cubic-bezier control points, used when easing === "bezier"
  spring?: SpringParams; // used when easing === "spring"
}

export type AnimatableProperty =
  | "positionX"
  | "positionY"
  | "positionZ"
  | "scale"
  | "rotation"
  | "opacity"
  | "blur"
  | "glow"
  | "shadow"
  | "brightness"
  | "contrast"
  | "hue"
  | "perspective"
  | "zPosition"
  | "anchorX"
  | "anchorY";

export type KeyframeTrack = Partial<Record<AnimatableProperty, Keyframe[]>>;

// ---- Physics -----------------------------------------------------------

export interface PhysicsBody {
  mass: number;
  velocity: Vector3;
  drag: number; // 0-1, fraction of velocity retained per second
  elasticity: number; // 0-1, bounce restitution
  gravity: number; // px/s^2, 0 to disable
}

// ---- Camera --------------------------------------------------------------

export type CameraMoveType =
  | "push"
  | "pull"
  | "pan"
  | "tilt"
  | "truck"
  | "pedestal"
  | "orbit"
  | "dolly"
  | "crane"
  | "tracking"
  | "focusPull"
  | "shake"
  | "static";

export interface CameraState {
  position: Vector3;
  rotationX: number; // tilt, degrees
  rotationY: number; // pan, degrees
  rotationZ: number; // roll, degrees
  fov: number; // degrees
  focusDistance: number; // for depth-of-field
}

export interface CameraMove {
  type: CameraMoveType;
  speed: "slow" | "medium" | "fast";
  intensity: number; // 0-1
  durationFrames: number;
  focusTarget?: Vector3;
}

// ---- Depth / Parallax ----------------------------------------------------

export type DepthLayer = "near" | "mid" | "far";

export interface DepthConfig {
  layer: DepthLayer;
  z: number; // arbitrary depth units, larger = farther
}

// ---- Particles -------------------------------------------------------

export type ParticleType =
  | "dust"
  | "smoke"
  | "fire"
  | "spark"
  | "glow"
  | "confetti"
  | "coins"
  | "dollarBills"
  | "stars"
  | "digitalParticles"
  | "lightRays";

export interface ParticleEmitterConfig {
  type: ParticleType;
  count: number;
  originX: number; // percent of frame width
  originY: number; // percent of frame height
  spreadDegrees: number;
  speed: number; // px/s baseline
  color: string;
  seed: number; // deterministic seed, e.g. a beat index
}

export interface ParticleInstance {
  id: number;
  x: number;
  y: number;
  rotation: number;
  scale: number;
  opacity: number;
}

// ---- Lighting --------------------------------------------------------

export type LightType = "ambient" | "spot" | "directional" | "rim" | "glow" | "bloom" | "gradient" | "highlight";

export interface LightSource {
  type: LightType;
  color: string;
  intensity: number; // 0-1
  x?: number; // percent, for spot/directional
  y?: number;
  angle?: number; // degrees, for directional/rim
}

// ---- Effects ---------------------------------------------------------

export type EffectType =
  | "lensFlare"
  | "chromaticAberration"
  | "bloom"
  | "noise"
  | "filmGrain"
  | "vignette"
  | "lightLeak"
  | "glitch"
  | "glassRefraction"
  | "shadow";

export interface EffectConfig {
  type: EffectType;
  intensity: number; // 0-1
}

// ---- Composition / Layout ---------------------------------------------

export type LayoutTemplateId =
  | "hero"
  | "comparison"
  | "splitScreen"
  | "top5"
  | "timeline"
  | "dashboard"
  | "pricing"
  | "statistics"
  | "tutorial";

export interface LayoutBox {
  id: string;
  xPercent: number; // center x, 0-100
  yPercent: number; // center y, 0-100
  widthPercent: number;
  heightPercent: number;
}

// ---- Story Engine bridge (read-only import of its types, no modification) ---

export type StoryCameraType =
  | "push" | "pull" | "orbit" | "pan" | "tracking" | "zoom" | "shake" | "focus" | "static";

export interface StoryCameraPlan {
  type: StoryCameraType;
  speed: "slow" | "medium" | "fast";
}

export interface StoryMotionPlan {
  animationPresetId: string;
  intensity: "subtle" | "standard" | "bold";
}

/** The minimal slice of a Story Engine Beat the Motion Engine needs — decoupled
 * by shape rather than importing story-engine/types.ts directly, so this
 * package has zero compile-time dependency on the Story Engine's internals. */
export interface MotionDirective {
  camera: StoryCameraPlan;
  motion: StoryMotionPlan;
  pace: "fast" | "medium" | "slow";
  durationFrames: number;
  /** Optional Inspector-driven overrides — merged over the engine's internally-computed
   * defaults in `planBeat`. Undefined means "use the automatic default", so every
   * existing directive (none of which set these) behaves byte-identically to before. */
  particleOverride?: Partial<ParticleEmitterConfig>;
  lightingOverride?: Partial<LightSource>;
  physicsOverride?: Partial<PhysicsBody>;
  depthOverride?: DepthLayer;
}
