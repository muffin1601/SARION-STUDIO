/**
 * direction.json — the AI Director's output. Sits ABOVE the Story Engine and
 * Motion Engine: it reads their (unmodified) public outputs — Beat[] and
 * MotionDirective/MotionPlan — and produces per-beat DIRECTION (camera
 * language, typography language, editing rhythm, brand checks, attention
 * prediction) plus whole-video artifacts (quality scores, critique,
 * thumbnail concept, audio direction). Nothing here changes what Story
 * Engine or Motion Engine export; DirectorBridge.ts is the only place that
 * turns direction.json back into inputs those two systems already accept.
 *
 * "The renderer should remain unaware of the Director" — direction.json is
 * consumed by DirectorBridge to produce ordinary MotionDirective values and
 * (optionally) scene reordering/timing hints a build script can fold into
 * project.config.json exactly like Phase 3 did with story.json. No
 * `src/remotion/*` file needs to change for this phase to exist.
 */

export type DirectorModeId =
  | "apple"
  | "mrwhosetheboss"
  | "futurepedia"
  | "aliabdaal"
  | "business"
  | "minimal"
  | "luxury"
  | "sarion";

export type Platform = "shorts" | "tiktok" | "instagram" | "long";

export interface BrandProfile {
  name: string;
  primaryColor: string;
  accentColor: string;
  fontHeading: string;
  fontBody: string;
  logoAssetName: string;
  allowedMotionFeels: Array<"minimal" | "tech" | "glow" | "slow">;
}

export type VideoGoal = "awareness" | "retention" | "conversion" | "education" | "entertainment";

export interface DirectorInput {
  /** Structural slice of a Story Engine Beat — matched by shape, not imported, same decoupling pattern as motion-engine's MotionDirective. */
  beats: DirectorBeatInput[];
  themeId: string;
  motionPackId: string;
  platform: Platform;
  brand: BrandProfile;
  goal: VideoGoal;
  directorModeId?: DirectorModeId; // if omitted, CreativeDirector infers one from themeId/goal
}

export interface DirectorBeatInput {
  id: string;
  purpose: string; // hook/problem/why/proof/demo/comparison/result/cta
  start: number;
  end: number;
  dominantEmotion: string;
  intensity: number;
  pace: "fast" | "medium" | "slow";
  headline: string;
  hookType?: string;
  cameraType: string; // Story Engine's CameraType string
  cameraSpeed: "slow" | "medium" | "fast";
  animationPresetId: string;
  motionIntensity: "subtle" | "standard" | "bold";
  suggestedAssetNames: string[];
  patternInterruptCount: number;
}

// ---- Per-beat direction --------------------------------------------------

export interface CameraLanguage {
  primaryMove: string;
  speed: "slow" | "medium" | "fast";
  allowShake: boolean;
  focusDiscipline: "always-sharp" | "rack-focus" | "shallow-dof";
}

export interface TypographyLanguage {
  weight: "regular" | "bold" | "black";
  caseStyle: "upper" | "sentence" | "title";
  emphasisStyle: "glow" | "underline" | "colorBlock" | "scale";
  maxWordsOnScreen: number;
}

export interface EditingDirection {
  transitionId: string;
  cutDurationFrames: number;
  sceneDensity: "sparse" | "balanced" | "dense";
}

export interface BeatDirection {
  beatId: string;
  camera: CameraLanguage;
  typography: TypographyLanguage;
  editing: EditingDirection;
  motionIntensityOverride?: "subtle" | "standard" | "bold";
  attentionScore: number; // 0-100 predicted viewer attention during this beat
  predictedDrop: boolean; // true if AttentionDirector predicts a retention drop here
  interruptSuggested: boolean;
  audioEmphasis: "silence" | "normal" | "swell" | "impact";
  brandViolations: string[]; // empty if clean
  /** Director-owned override of which suggested asset is primary for this beat — RevisionPlanner's only lever over "assets" without touching Story/Asset Engine inputs. */
  primaryAssetOverride?: string;
}

// ---- Whole-video artifacts ------------------------------------------------

export interface AttentionCurvePoint {
  second: number;
  attention: number; // 0-100
}

export interface ThumbnailConcept {
  composition: "centered" | "ruleOfThirds" | "diagonal";
  focalPoint: string; // e.g. "ChatGPT logo" or a beat headline
  text: string;
  emotion: string;
  contrastStrategy: string;
  negativeSpacePercent: number;
  safeCropNote: string;
}

export type SFXPlacement = { atSecond: number; type: "impact" | "whoosh" | "pop" | "riser" | "silence_cut" };

export interface AudioDirection {
  musicEnergyCurve: Array<{ second: number; energy: number }>; // 0-1
  sfxPlacements: SFXPlacement[];
  silenceMoments: number[]; // seconds where music/SFX should duck to near-zero for emphasis
  beatDrops: number[]; // seconds aligned to high-emotion/hook beats
}

// ---- Quality ---------------------------------------------------------

export interface QualityScores {
  overall: number;
  hook: number;
  retention: number;
  visualQuality: number;
  motionQuality: number;
  storyQuality: number;
  brandConsistency: number;
  thumbnailQuality: number;
  ctaStrength: number;
}

export type CritiqueCategory =
  | "static_section"
  | "weak_hook"
  | "repetitive_motion"
  | "weak_cta"
  | "overused_effect"
  | "too_much_text"
  | "weak_pacing"
  | "asset_repetition"
  | "scene_imbalance"
  | "camera_repetition";

export interface CritiqueFinding {
  category: CritiqueCategory;
  beatId?: string;
  severity: "low" | "medium" | "high";
  message: string;
  recommendation: string;
}

export interface QualityGateResult {
  passed: boolean;
  blockingReasons: string[];
}

export interface RevisionAction {
  beatId: string;
  field: "camera" | "motionIntensity" | "typography" | "asset" | "transition";
  from: string;
  to: string;
  reason: string;
}

export interface RevisionRecord {
  iteration: number;
  scoresBefore: QualityScores;
  actions: RevisionAction[];
  scoresAfter: QualityScores;
}

export interface DirectionDocument {
  meta: {
    directorModeId: DirectorModeId;
    platform: Platform;
    goal: VideoGoal;
    generatedAt: string;
    revisionCount: number;
  };
  beats: BeatDirection[];
  attentionCurve: AttentionCurvePoint[];
  thumbnail: ThumbnailConcept;
  audio: AudioDirection;
  critique: CritiqueFinding[];
  scores: QualityScores;
  qualityGate: QualityGateResult;
  revisionHistory: RevisionRecord[];
}
