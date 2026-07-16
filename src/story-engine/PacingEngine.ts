import platformProfiles from "./presets/platformProfiles.json";
import type { Emotion, Pace, Platform } from "./types";

export interface PlatformProfile {
  maxSceneSeconds: number;
  captionDensity: "sparse" | "normal" | "dense";
  motionMultiplier: number;
  interruptEveryMinSeconds: number;
  interruptEveryMaxSeconds: number;
}

const PROFILES = platformProfiles as unknown as Record<Platform, PlatformProfile>;

export function getPlatformProfile(platform: Platform): PlatformProfile {
  return PROFILES[platform] ?? PROFILES.shorts;
}

const HIGH_ENERGY_EMOTIONS = new Set<Emotion>(["excitement", "urgency", "surprise", "fear"]);

/**
 * Classifies a beat's pace from its information density and emotional
 * intensity, then derives concrete multipliers (scene length, motion
 * intensity, camera speed, text density) that ScenePlanner/RetentionEngine
 * apply — this is the single place "fast/medium/slow" turns into numbers.
 */
export function classifyPace(informationDensity: number, emotionIntensity: number, dominantEmotion: Emotion): Pace {
  const energy = (HIGH_ENERGY_EMOTIONS.has(dominantEmotion) ? 0.3 : 0) + emotionIntensity * 0.4 - informationDensity * 0.3;

  if (informationDensity > 0.6) return "slow"; // dense facts need time to land
  if (energy > 0.3) return "fast";
  if (energy < 0.05) return "slow"; // low emotional energy and low density both read as unhurried
  return "medium";
}

export interface PaceAdjustment {
  sceneLengthMultiplier: number;
  motionIntensityMultiplier: number;
  cameraSpeed: "slow" | "medium" | "fast";
  textDensity: "sparse" | "normal" | "dense";
}

const PACE_ADJUSTMENTS: Record<Pace, PaceAdjustment> = {
  fast: { sceneLengthMultiplier: 0.85, motionIntensityMultiplier: 1.3, cameraSpeed: "fast", textDensity: "dense" },
  medium: { sceneLengthMultiplier: 1.0, motionIntensityMultiplier: 1.0, cameraSpeed: "medium", textDensity: "normal" },
  slow: { sceneLengthMultiplier: 1.25, motionIntensityMultiplier: 0.7, cameraSpeed: "slow", textDensity: "sparse" },
};

export function getPaceAdjustment(pace: Pace): PaceAdjustment {
  return PACE_ADJUSTMENTS[pace];
}
