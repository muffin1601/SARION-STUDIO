/**
 * story.json schema — the Story Engine's output, and (per the mission) meant
 * to become the studio's real source of truth. It does NOT replace or modify
 * `src/types/index.ts` (ProjectConfig/Scene/Layer) — that remains the
 * renderer's contract. `adapters/storyToScenes.ts` is the one-way bridge from
 * a StoryDocument to a Scene[] the existing GenericComposition already knows
 * how to render, so the rendering engine's architecture is untouched.
 */
import type { TranscriptWord } from "../types";

export type Platform = "shorts" | "tiktok" | "instagram" | "long";

export type NarrativePurpose =
  | "hook"
  | "problem"
  | "why"
  | "proof"
  | "demo"
  | "comparison"
  | "result"
  | "cta";

export type HookType =
  | "question"
  | "bold_claim"
  | "statistic"
  | "warning"
  | "contrarian"
  | "mistake"
  | "secret"
  | "top_list"
  | "comparison"
  | "none";

export type Emotion =
  | "curiosity"
  | "excitement"
  | "fear"
  | "urgency"
  | "trust"
  | "authority"
  | "relief"
  | "surprise"
  | "confidence"
  | "neutral";

export type Pace = "fast" | "medium" | "slow";

export type PatternInterruptType =
  | "camera_movement"
  | "zoom"
  | "asset_swap"
  | "particle_burst"
  | "counter_animation"
  | "statistic"
  | "visual_comparison"
  | "motion_change"
  | "typography_change";

export type CameraType = "push" | "pull" | "orbit" | "pan" | "tracking" | "zoom" | "shake" | "focus" | "static";

export interface EmotionScore {
  emotion: Emotion;
  intensity: number; // 0-1
}

export interface SentenceAnalysis {
  index: number;
  text: string;
  start: number;
  end: number;
  words: TranscriptWord[];
  hook: { type: HookType; confidence: number };
  emotions: EmotionScore[]; // sorted, dominant first
  dominantEmotion: Emotion;
  topics: string[]; // entities/keywords detected (brands, money, numbers, keywords)
  informationDensity: number; // 0-1, higher = more facts/numbers/entities packed in
  narrativePurpose: NarrativePurpose;
}

export interface PatternInterrupt {
  atSecond: number;
  type: PatternInterruptType;
  reason: string;
}

export interface CameraPlan {
  type: CameraType;
  speed: "slow" | "medium" | "fast";
}

export interface MotionPlan {
  animationPresetId: string; // resolves against presets/animationPresets.json
  intensity: "subtle" | "standard" | "bold";
}

export interface TypographyPlan {
  fontSizeScale: number; // multiplier on the caption style's base font size
  density: "sparse" | "normal" | "dense"; // words per line
  emphasisBoost: boolean; // extra glow/scale on emphasis words
}

export interface VisualSuggestion {
  assetType: string; // AssetRequestType from asset-engine, kept as string to avoid a hard import coupling
  assetName: string;
  role: "primary" | "supporting" | "background";
}

export interface Beat {
  id: string;
  purpose: NarrativePurpose;
  sentenceIndexes: number[];
  start: number;
  end: number;
  dominantEmotion: Emotion;
  intensity: number;
  pace: Pace;
  hook?: { type: HookType; confidence: number };
  headline: string;
  suggestedAssets: VisualSuggestion[];
  camera: CameraPlan;
  motion: MotionPlan;
  typography: TypographyPlan;
  transitionInPresetId: string;
  patternInterrupts: PatternInterrupt[];
}

export interface Act {
  id: string;
  name: "setup" | "confrontation" | "resolution";
  beatIds: string[];
  start: number;
  end: number;
}

export interface StoryMeta {
  platform: Platform;
  themeId: string;
  motionPackId: string;
  sceneTemplateId: string;
  totalDurationSeconds: number;
  generatedAt: string;
}

export interface StoryDocument {
  meta: StoryMeta;
  sentences: SentenceAnalysis[];
  acts: Act[];
  beats: Beat[];
}

export interface StoryEngineInput {
  script?: string; // optional plain-text script, used only if transcriptWords is absent
  transcriptWords: TranscriptWord[];
  themeId: string;
  motionPackId: string;
  platform: Platform;
  brandName?: string; // for CTAPlanner, e.g. "SARION"
}
