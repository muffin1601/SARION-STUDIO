import platformProfilesJson from "../story-engine/presets/platformProfiles.json";
import type { CameraLanguage, EditingDirection, Platform, TypographyLanguage } from "./types";

interface PlatformProfile {
  maxSceneSeconds: number;
  captionDensity: "sparse" | "normal" | "dense";
  motionMultiplier: number;
  interruptEveryMinSeconds: number;
  interruptEveryMaxSeconds: number;
}
const PROFILES = platformProfilesJson as unknown as Record<Platform, PlatformProfile>;

export function getPlatformProfile(platform: Platform): PlatformProfile {
  return PROFILES[platform] ?? PROFILES.shorts;
}

/**
 * Applies platform-specific ceilings on top of whatever the Creative/Visual/
 * Editing Directors already decided — reuses the SAME `platformProfiles.json`
 * the Story Engine's PacingEngine already reads (Phase 3), so a director's
 * platform behavior can never drift from what pacing/retention already
 * assume for that platform.
 */
export function applyPlatformConstraints(
  platform: Platform,
  fps: number,
  camera: CameraLanguage,
  typography: TypographyLanguage,
  editing: EditingDirection
): { camera: CameraLanguage; typography: TypographyLanguage; editing: EditingDirection } {
  const profile = getPlatformProfile(platform);
  const maxCutFrames = Math.round(profile.maxSceneSeconds * fps);

  const cappedWords =
    profile.captionDensity === "dense"
      ? Math.min(typography.maxWordsOnScreen, 4)
      : profile.captionDensity === "sparse"
        ? typography.maxWordsOnScreen
        : Math.min(typography.maxWordsOnScreen, 6);

  return {
    camera: { ...camera, allowShake: camera.allowShake && profile.motionMultiplier >= 1 },
    typography: { ...typography, maxWordsOnScreen: cappedWords },
    editing: {
      ...editing,
      cutDurationFrames: Math.min(editing.cutDurationFrames, maxCutFrames),
      sceneDensity: profile.captionDensity === "dense" ? "dense" : editing.sceneDensity,
    },
  };
}
