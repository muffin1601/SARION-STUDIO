import { planCameraMove } from "./CameraPlanner";
import { evaluateCamera, cameraStateToCssTransform } from "./CameraEngine";
import { cinematicPushGraph, dataPointPopGraph, evaluateGraph, heroRevealGraph, type AnimationGraph } from "./AnimationComposer";
import { depthConfigFor, perspectiveScale, zIndexForDepth, depthHazeBlur } from "./DepthEngine";
import { parallaxForLayer } from "./ParallaxEngine";
import { depthOfFieldBlur } from "./FocusEngine";
import { cameraMotionBlur, combineBlur } from "./MotionBlurEngine";
import { composeEffects } from "./EffectsEngine";
import type { CameraMove, CameraState, DepthLayer, EffectConfig, LightSource, MotionDirective, ParticleEmitterConfig, PhysicsBody } from "./types";

/**
 * The top-level Motion Engine facade — the ONLY entry point a renderer
 * component should need. Given a beat's MotionDirective (what the Story
 * Engine decided WHAT should happen) and a layer's depth placement, produces
 * everything HOW it should move: camera transform, layer transform, filters
 * (blur/glow/DoF/motion blur/post effects), particles, and lighting.
 *
 * Two-step API, mirroring how a real production works: `planBeat` happens
 * once per beat (decides the camera move + which animation graph to run,
 * pure planning, no frame yet); `evaluateFrame` happens every frame (pure
 * function of frame number, safe for Remotion's out-of-order rendering).
 */
export interface MotionPlan {
  camera: CameraMove;
  graph: AnimationGraph;
  depthLayer: DepthLayer;
  /** Resolved from `MotionDirective.physicsOverride`, if any — carried on the plan (rather than
   * threaded as a separate `evaluateFrame` argument) so the public `evaluateFrame` signature
   * stays stable while the "physics" easing curve can still be Inspector-tunable. */
  physics?: Partial<PhysicsBody>;
}

const GRAPH_BY_PRESET: Record<string, (durationFrames: number, seed: number) => AnimationGraph> = {
  scaleGlowPop: (d, s) => heroRevealGraph(d, s),
  bounce: (d, s) => heroRevealGraph(d, s),
  overshoot: (d, s) => dataPointPopGraph(d, s),
  pop: (d, s) => dataPointPopGraph(d, s),
  slideUp: (d, s) => cinematicPushGraph(d, s),
  shakePop: (d, s) => heroRevealGraph(d, s, "#FF2FD0"),
  elastic: (d, s) => cinematicPushGraph(d, s),
  fadeIn: (d, s) => cinematicPushGraph(d, s),
};

function graphForPreset(presetId: string, durationFrames: number, seed: number): AnimationGraph {
  const builder = GRAPH_BY_PRESET[presetId] ?? GRAPH_BY_PRESET.slideUp;
  return builder(durationFrames, seed);
}

const DEPTH_BY_PURPOSE_INTENSITY: Record<MotionDirective["motion"]["intensity"], DepthLayer> = {
  subtle: "far",
  standard: "mid",
  bold: "near",
}; // bolder beats put their hero content nearer camera — reads bigger and punchier

/** Merges an Inspector-driven partial particle override onto the preset's base config —
 * `emitterPreset`'s own doc comment already calls its output "all overridable". */
function applyParticleOverride(
  base: ParticleEmitterConfig | undefined,
  override: Partial<ParticleEmitterConfig> | undefined
): ParticleEmitterConfig | undefined {
  if (!override) return base;
  const fallback = base ?? { type: "glow" as const, count: 20, originX: 50, originY: 50, spreadDegrees: 60, speed: 120, color: "#3EA6FF", seed: 0 };
  return { ...fallback, ...override };
}

function applyLightingOverride(base: LightSource[] | undefined, override: Partial<LightSource> | undefined): LightSource[] | undefined {
  if (!override) return base;
  const [first, ...rest] = base ?? [];
  const fallback: LightSource = first ?? { type: "ambient", color: "#3EA6FF", intensity: 0.5 };
  return [{ ...fallback, ...override }, ...rest];
}

/** Step 1 — plan once per beat. `seed` should be stable per beat (e.g. a beat index) for deterministic particles. */
export function planBeat(directive: MotionDirective, seed: number): MotionPlan {
  const graph = graphForPreset(directive.motion.animationPresetId, directive.durationFrames, seed);

  return {
    camera: planCameraMove(directive),
    graph: {
      ...graph,
      particles: applyParticleOverride(graph.particles, directive.particleOverride),
      lights: applyLightingOverride(graph.lights, directive.lightingOverride),
    },
    depthLayer: directive.depthOverride ?? DEPTH_BY_PURPOSE_INTENSITY[directive.motion.intensity],
    physics: directive.physicsOverride,
  };
}

export interface MotionFrame {
  cameraState: CameraState;
  cameraTransform: string;
  layerTransform: string;
  layerFilter: string;
  layerOpacity: number;
  zIndex: number;
  particles: ReturnType<typeof evaluateGraph>["particles"];
  lightingCss: ReturnType<typeof evaluateGraph>["lightingCss"];
}

/** Step 2 — evaluate at an arbitrary frame. Pure function of (plan, frame, fps, focusTarget). */
export function evaluateFrame(
  plan: MotionPlan,
  frame: number,
  fps: number,
  postEffects: EffectConfig[] = []
): MotionFrame {
  const cameraState = evaluateCamera(plan.camera, frame);
  const previousCameraState = evaluateCamera(plan.camera, Math.max(0, frame - 1));
  const depth = depthConfigFor(plan.depthLayer);
  const resolved = evaluateGraph(plan.graph, frame, fps, plan.physics);

  const parallax = parallaxForLayer(cameraState, depth.z);
  const scale = perspectiveScale(depth.z) * (resolved.properties.scale ?? 1);
  const rotation = resolved.properties.rotation ?? 0;
  const translateX = (resolved.properties.positionX ?? 0) + parallax.x;
  const translateY = (resolved.properties.positionY ?? 0) + parallax.y;

  const dofBlur = depthOfFieldBlur(depth.z, cameraState.focusDistance);
  const hazeBlur = depthHazeBlur(depth.z);
  const cameraDelta = {
    x: cameraState.position.x - previousCameraState.position.x,
    y: cameraState.position.y - previousCameraState.position.y,
    z: cameraState.position.z - previousCameraState.position.z,
  };
  const camBlur = cameraMotionBlur(cameraDelta, fps);
  const explicitBlur = resolved.properties.blur ?? 0;
  const totalBlur = combineBlur(dofBlur, hazeBlur, camBlur, explicitBlur);

  const glow = resolved.properties.glow ?? 0;
  const brightness = resolved.properties.brightness ?? 1;
  const shadow = resolved.properties.shadow ?? 0;

  const effects = composeEffects(postEffects, frame);

  const filterParts = [
    totalBlur > 0.05 ? `blur(${totalBlur.toFixed(2)}px)` : "",
    glow > 0.02 ? `drop-shadow(0 0 ${(glow * 30).toFixed(1)}px rgba(0,200,255,${glow.toFixed(2)}))` : "",
    brightness !== 1 ? `brightness(${brightness.toFixed(3)})` : "",
    shadow > 0.02 ? `drop-shadow(0 ${(shadow * 20).toFixed(1)}px ${(shadow * 20).toFixed(1)}px rgba(0,0,0,${(shadow * 0.5).toFixed(2)}))` : "",
    effects.filter ?? "",
  ].filter(Boolean);

  return {
    cameraState,
    cameraTransform: cameraStateToCssTransform(cameraState),
    layerTransform: `translate3d(${translateX.toFixed(2)}px, ${translateY.toFixed(2)}px, 0) scale(${scale.toFixed(4)}) rotate(${rotation.toFixed(2)}deg)`,
    layerFilter: filterParts.join(" "),
    layerOpacity: resolved.properties.opacity ?? 1,
    zIndex: zIndexForDepth(depth.z),
    particles: resolved.particles,
    lightingCss: resolved.lightingCss,
  };
}
