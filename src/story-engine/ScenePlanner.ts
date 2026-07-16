import themeMotionProfilesJson from "./presets/themeMotionProfiles.json";
import { classifyPace, getPaceAdjustment, getPlatformProfile } from "./PacingEngine";
import { planPatternInterrupts } from "./RetentionEngine";
import { planTransition } from "./TransitionPlanner";
import { suggestVisuals } from "./VisualSuggestionEngine";
import type { RawBeat } from "./BeatDetector";
import type { AssetEngine } from "../asset-engine/AssetEngine";
import type {
  Beat,
  CameraType,
  Emotion,
  MotionPlan,
  NarrativePurpose,
  Pace,
  Platform,
  SentenceAnalysis,
  TypographyPlan,
} from "./types";

interface ThemeMotionProfile {
  motionFeel: "minimal" | "tech" | "glow" | "slow";
  cameraBias: CameraType[];
  intensityCap: "subtle" | "standard" | "bold";
}
const THEME_PROFILES = themeMotionProfilesJson as unknown as Record<string, ThemeMotionProfile>;

const PURPOSE_CAMERA_INDEX: Record<NarrativePurpose, number> = {
  hook: 0,
  problem: 2,
  why: 2,
  proof: 0,
  demo: 1,
  comparison: 1,
  result: 0,
  cta: 0,
};

const HIGH_ENERGY_EMOTIONS = new Set<Emotion>(["excitement", "urgency", "surprise", "fear"]);

const INTENSITY_ORDER = ["subtle", "standard", "bold"] as const;
type IntensityLevel = (typeof INTENSITY_ORDER)[number];

function capIntensity(level: IntensityLevel, cap: IntensityLevel): IntensityLevel {
  return INTENSITY_ORDER.indexOf(level) > INTENSITY_ORDER.indexOf(cap) ? cap : level;
}

/** Purpose+pace -> which existing animationPresets.json id to drive the beat's entrance. */
function chooseAnimationPreset(purpose: NarrativePurpose, pace: Pace, motionFeel: ThemeMotionProfile["motionFeel"]): string {
  if (motionFeel === "minimal") return pace === "fast" ? "slideUp" : "fadeIn";
  if (motionFeel === "slow") return "elastic";
  if (motionFeel === "glow") return purpose === "hook" || purpose === "proof" || purpose === "cta" ? "scaleGlowPop" : "shakePop";
  // "tech" default
  if (purpose === "hook" || purpose === "proof") return "bounce";
  if (purpose === "cta") return "overshoot";
  if (pace === "fast") return "pop";
  return "slideUp";
}

function pickCamera(purpose: NarrativePurpose, profile: ThemeMotionProfile, cameraSpeed: "slow" | "medium" | "fast") {
  const bias = profile.cameraBias.length ? profile.cameraBias : ["push", "pan", "zoom"];
  const type = bias[PURPOSE_CAMERA_INDEX[purpose] % bias.length] as CameraType;
  return { type, speed: cameraSpeed };
}

function densityForPace(pace: Pace, platformDensity: "sparse" | "normal" | "dense"): "sparse" | "normal" | "dense" {
  if (pace === "fast") return "dense";
  if (pace === "slow") return "sparse";
  return platformDensity;
}

/**
 * Enriches a RawBeat (from BeatDetector) into a full story.json Beat:
 * camera plan, motion plan, typography plan, suggested assets, pattern
 * interrupts, and the transition that leads INTO it. Theme-aware (via
 * presets/themeMotionProfiles.json) and platform-aware (via PacingEngine's
 * platform profiles) — the same beat plans very differently for `apple` +
 * `long` (slow, minimal, sparse) vs `cyberpunk` + `shorts` (fast, bold, dense).
 */
export function planScene(
  rawBeat: RawBeat,
  sentences: SentenceAnalysis[],
  prevEmotion: Emotion | undefined,
  assetEngine: AssetEngine,
  themeId: string,
  platform: Platform
): Beat {
  const beatSentences = sentences.filter((s) => rawBeat.sentenceIndexes.includes(s.index));
  const avgInfoDensity = beatSentences.length
    ? beatSentences.reduce((sum, s) => sum + s.informationDensity, 0) / beatSentences.length
    : 0.3;
  const topics = Array.from(new Set(beatSentences.flatMap((s) => s.topics)));
  const hasNumericTopic = topics.some((t) => /\d/.test(t));

  const pace = classifyPace(avgInfoDensity, rawBeat.intensity, rawBeat.dominantEmotion);
  const paceAdjustment = getPaceAdjustment(pace);
  const platformProfile = getPlatformProfile(platform);
  const themeProfile = THEME_PROFILES[themeId] ?? THEME_PROFILES.default;

  const camera = pickCamera(rawBeat.purpose, themeProfile, paceAdjustment.cameraSpeed);

  const rawIntensity: IntensityLevel = paceAdjustment.motionIntensityMultiplier >= 1.2 ? "bold" : paceAdjustment.motionIntensityMultiplier <= 0.8 ? "subtle" : "standard";
  const motion: MotionPlan = {
    animationPresetId: chooseAnimationPreset(rawBeat.purpose, pace, themeProfile.motionFeel),
    intensity: capIntensity(rawIntensity, themeProfile.intensityCap),
  };

  const typography: TypographyPlan = {
    fontSizeScale: pace === "fast" ? 1.1 : pace === "slow" ? 0.95 : 1.0,
    density: densityForPace(pace, platformProfile.captionDensity),
    emphasisBoost: HIGH_ENERGY_EMOTIONS.has(rawBeat.dominantEmotion) || (rawBeat.hook?.confidence ?? 0) > 0.7,
  };

  const beatText = beatSentences.map((s) => s.text).join(" ") || rawBeat.headline;
  const suggestedAssets = suggestVisuals(beatText, assetEngine);

  const durationSeconds = Math.max(0.5, rawBeat.end - rawBeat.start) * paceAdjustment.sceneLengthMultiplier;
  const patternInterrupts = planPatternInterrupts(rawBeat.start, durationSeconds, pace, platformProfile, hasNumericTopic);

  const transitionInPresetId = planTransition(prevEmotion, rawBeat.dominantEmotion, pace);

  return {
    id: rawBeat.id,
    purpose: rawBeat.purpose,
    sentenceIndexes: rawBeat.sentenceIndexes,
    start: rawBeat.start,
    end: rawBeat.start + durationSeconds,
    dominantEmotion: rawBeat.dominantEmotion,
    intensity: rawBeat.intensity,
    pace,
    hook: rawBeat.hook,
    headline: rawBeat.headline,
    suggestedAssets,
    camera,
    motion,
    typography,
    transitionInPresetId,
    patternInterrupts,
  };
}
