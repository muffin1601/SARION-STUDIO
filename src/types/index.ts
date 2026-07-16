/**
 * SARION Studio core types.
 *
 * Everything the renderer draws comes from these shapes — a Project is fully
 * described by ProjectConfig + Scene[] + the preset libraries it references
 * by id (theme, motionPack, captionStyle, animation presets). No component
 * in src/remotion is allowed to special-case a scene id, a video's content,
 * or a brand name — that is the "no hardcoded scenes" rule this package exists
 * to enforce.
 */

import type { MotionDirective, EffectConfig } from "../motion-engine/types";

export type AspectRatio = "9:16" | "16:9" | "1:1";
export type FrameRate = 24 | 30 | 60;
export type Resolution = "1080p" | "1440p" | "4K";
export type VideoFormat = "short" | "long";

export interface ProjectMeta {
  id: string;
  name: string;
  format: VideoFormat;
  aspectRatio: AspectRatio;
  fps: FrameRate;
  resolution: Resolution;
  themeId: string;
  motionPackId: string;
  captionStyleId: string;
  /** Inspector-driven per-project overrides merged over the resolved CaptionStyle preset — never mutates the shared preset file. */
  captionStyleOverride?: Partial<CaptionStyle>;
}

export const RESOLUTION_PX: Record<Resolution, { w: number; h: number }> = {
  "1080p": { w: 1080, h: 1920 },
  "1440p": { w: 1440, h: 2560 },
  "4K": { w: 2160, h: 3840 },
};

export function frameSize(meta: ProjectMeta): { width: number; height: number } {
  const base = RESOLUTION_PX[meta.resolution];
  const longEdge = Math.max(base.w, base.h);
  const shortEdge = Math.min(base.w, base.h);
  if (meta.aspectRatio === "9:16") return { width: shortEdge, height: longEdge };
  if (meta.aspectRatio === "16:9") return { width: longEdge, height: shortEdge };
  return { width: shortEdge, height: shortEdge }; // 1:1
}

// ---- Transcript (Whisper output) --------------------------------------

export interface TranscriptWord {
  word: string;
  start: number; // seconds
  end: number;
}

export interface TranscriptSentence {
  text: string;
  start: number;
  end: number;
  words: TranscriptWord[];
}

// ---- Emphasis ------------------------------------------------------------

export type EmphasisCategory = "money" | "number" | "ai_tool" | "company" | "keyword";

export interface EmphasisMatch {
  word: string;
  category: EmphasisCategory;
}

// ---- Scenes & Layers -------------------------------------------------

export type SceneRole =
  | "hook"
  | "problem"
  | "explanation"
  | "demo"
  | "comparison"
  | "proof"
  | "cta";

export type LayerType =
  | "text"
  | "logoBadge"
  | "image"
  | "video"
  | "shape"
  | "particles"
  | "chart"
  | "iconCascade"
  | "glassCard"
  /** Generic checklist-asset layer — renders an image or video (auto-detected from the
   * resolved file's extension) with `objectFit: cover`. The one new type the Composition
   * Engine uses for every asset category the renderer has no bespoke primitive for, so
   * adding a category never requires a new LayerType (`props.src`, `props.mediaType`,
   * `props.volume?`, `props.loop?`). */
  | "media";

export interface LayerTransform {
  x?: number; // percent of frame, 0-100, center-anchored offset
  y?: number;
  /** Box size as percent of frame width/height. Undefined means "fill the frame" (every
   * pre-existing layer's exact current behavior). A `media` layer's `objectFit: cover` fills
   * WHATEVER box it's given — sizing it down via width/height is what actually makes a "card"
   * smaller than the background, not `scale` (scale zooms an already-sized box, it doesn't
   * shrink a full-bleed one — that distinction is what LayoutPlanner's boxToTransform sets). */
  width?: number;
  height?: number;
  scale?: number;
  rotate?: number;
  opacity?: number;
}

export interface Layer {
  id: string;
  type: LayerType;
  /** Free-form per-type payload (text content, logo brand key, asset ref id, chart data...) */
  props: Record<string, unknown>;
  transform?: LayerTransform;
  /** id into the motion pack's animationPresets, applied on enter/idle/exit */
  animation?: {
    enter?: string;
    idle?: string;
    exit?: string;
  };
  /** local frame offset within the scene this layer starts animating at */
  delayFrames?: number;
  emphasis?: boolean;
  /** When false, the renderer skips SafeAreaEngine clamping for this layer's transform. Defaults to true (clamp). */
  respectSafeArea?: boolean;
  /** Local-to-scene visibility window, in frames. Both undefined (the default for every
   * pre-existing layer) means "spans the whole scene", exactly like today. When both are
   * set, the renderer wraps this layer in its own Sequence so it can appear mid-scene and
   * leave before the scene ends — e.g. an 8s b-roll clip inside an 12s scene. */
  startFrame?: number;
  durationFrames?: number;
}

export interface Scene {
  id: string;
  role: SceneRole;
  startFrame: number;
  durationFrames: number;
  voStart: number;
  voEnd: number;
  headline: string;
  subtitle?: string;
  transcriptText: string;
  transitionInPresetId: string;
  layers: Layer[];
  /** When present, the renderer drives this scene's camera/particles/lighting/depth via
   * MotionEngine.planBeat/evaluateFrame instead of the legacy shake/breathe camera. */
  motionDirective?: MotionDirective;
  /** Post-processing effects (motion blur/chromatic aberration/bloom/noise/film grain/glass/lens flare/vignette),
   * passed as `postEffects` to `evaluateFrame`. */
  effects?: EffectConfig[];
  /** When false, the scene is excluded from the rendered/exported composition (but stays in the timeline for editing). */
  visible?: boolean;
  /** Inspector-only editing guard — prevents accidental timeline drag/trim/delete. Does not affect rendering. */
  locked?: boolean;
  /** Free-form production notes, never rendered. */
  notes?: string;
}

// ---- Theme -------------------------------------------------------------

export interface ThemeColors {
  background: string;
  surface: string;
  primary: string;
  accent: string;
  text: string;
  textMuted: string;
}

export interface Theme {
  id: string;
  name: string;
  colors: ThemeColors;
  fontHeading: string;
  fontBody: string;
  cornerRadius: number;
  glass: {
    blur: number;
    fillOpacity: number;
    borderOpacity: number;
  };
  glow: {
    color: string;
    intensity: number;
  };
  backgroundStyle: "mesh" | "grid" | "particles" | "solid";
}

// ---- Motion pack & animation presets -----------------------------------

export interface SpringConfig {
  damping: number;
  stiffness: number;
  mass?: number;
}

export interface AnimationPreset {
  id: string;
  label: string;
  /** properties this preset drives, and their from/to range over durationFrames */
  properties: Array<{
    property: "scale" | "opacity" | "translateY" | "translateX" | "rotate" | "blur" | "glow";
    from: number;
    to: number;
  }>;
  durationFrames: number;
  spring?: SpringConfig;
  loop?: boolean;
}

export interface MotionPack {
  id: string;
  name: string;
  description: string;
  /** which animation preset ids are used for each semantic role */
  defaults: {
    textEnter: string;
    emphasisEnter: string;
    logoEnter: string;
    sceneTransition: string;
    cameraIdle: string;
  };
  cameraShakeIntensity: number;
  breathingScaleAmplitude: number;
}

// ---- Captions ------------------------------------------------------------

export interface CaptionStyle {
  id: string;
  name: string;
  fontSize: number;
  fontWeight: number;
  fontFamily: "heading" | "body";
  normalColor: string;
  emphasisColor: string;
  emphasisAnimation: "scaleGlowPop" | "shakePop" | "bounceHighlight" | "underlineSlide";
  position: "bottom" | "center" | "top";
  wordsPerLine: number;
  lineHeight?: number;
  letterSpacing?: number;
  align?: "left" | "center" | "right";
  gradient?: { from: string; to: string };
  strokeColor?: string;
  strokeWidth?: number;
  shadow?: { color: string; blur: number; offsetX: number; offsetY: number };
  autoWrap?: boolean;
}

// ---- Full project -------------------------------------------------------

export interface ProjectConfig {
  meta: ProjectMeta;
  scenes: Scene[];
  audio: {
    voiceoverFile: string;
    musicFile?: string;
    sfxCues: Array<{ atFrame: number; file: string; volume: number; fadeInFrames?: number; fadeOutFrames?: number }>;
    musicDucking?: { enabled: boolean; duckVolume: number };
  };
}
