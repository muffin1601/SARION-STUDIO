import themesJson from "../presets/themes.json";
import themeMotionProfilesJson from "../story-engine/presets/themeMotionProfiles.json";
import type { BrandProfile, DirectorBeatInput } from "./types";

interface ThemeRecord {
  id: string;
  colors: { primary: string; accent: string; [k: string]: string };
}
const THEMES = themesJson as ThemeRecord[];
const MOTION_PROFILES = themeMotionProfilesJson as Record<string, { motionFeel: "minimal" | "tech" | "glow" | "slow" }>;

function normalizeColor(c: string): string {
  return c.trim().toLowerCase();
}

/**
 * Brand consistency enforcement — reads the SAME theme/motion-profile presets
 * already used by the Rendering Engine (Phase 1) and Motion Engine (Phase 4),
 * never a parallel brand color list, so "wrong colors" can only mean the
 * chosen theme itself genuinely doesn't match the brand — not a director-side
 * data drift bug.
 */
export function checkThemeColorConsistency(themeId: string, brand: BrandProfile): string[] {
  const theme = THEMES.find((t) => t.id === themeId);
  if (!theme) return [`Unknown theme id "${themeId}" — cannot verify brand color consistency`];

  const violations: string[] = [];
  const themeColors = [theme.colors.primary, theme.colors.accent].map(normalizeColor);
  const brandColors = [brand.primaryColor, brand.accentColor].map(normalizeColor);

  const anyMatch = brandColors.some((bc) => themeColors.includes(bc));
  if (!anyMatch) {
    violations.push(
      `Theme "${themeId}" colors (${theme.colors.primary}, ${theme.colors.accent}) don't match brand colors (${brand.primaryColor}, ${brand.accentColor})`
    );
  }
  return violations;
}

export function checkMotionLanguageConsistency(themeId: string, brand: BrandProfile): string[] {
  const profile = MOTION_PROFILES[themeId] ?? MOTION_PROFILES.default;
  if (!profile) return [];
  if (!brand.allowedMotionFeels.includes(profile.motionFeel)) {
    return [`Theme "${themeId}"'s motion feel ("${profile.motionFeel}") is not in the brand's allowed motion feels (${brand.allowedMotionFeels.join(", ")})`];
  }
  return [];
}

/** CTA beats must feature the brand's own logo, never a competitor/other asset as the primary visual. */
export function checkLogoUsage(beat: DirectorBeatInput, brand: BrandProfile): string[] {
  if (beat.purpose !== "cta") return [];
  const mentionsBrandLogo = beat.suggestedAssetNames.some(
    (name) => name.toLowerCase() === brand.logoAssetName.toLowerCase()
  );
  if (!mentionsBrandLogo) {
    return [`CTA beat "${beat.id}" does not feature the brand logo ("${brand.logoAssetName}") among its suggested assets`];
  }
  return [];
}

/** Full per-beat brand check — the list attached to BeatDirection.brandViolations. */
export function checkBeatBrandCompliance(beat: DirectorBeatInput, themeId: string, brand: BrandProfile): string[] {
  return [...checkLogoUsage(beat, brand)];
}

/** Whole-video checks that don't belong to any single beat. */
export function checkVideoBrandCompliance(themeId: string, brand: BrandProfile): string[] {
  return [...checkThemeColorConsistency(themeId, brand), ...checkMotionLanguageConsistency(themeId, brand)];
}
