import type { DirectorModeId } from "../director/types";
import type { ColorPhase } from "../color-script/ColorScriptEngine";

export type LightingStyle =
  | "golden_hour"
  | "studio"
  | "corporate"
  | "luxury_apple"
  | "cyberpunk"
  | "natural"
  | "soft_window"
  | "blue_hour"
  | "neon"
  | "moody"
  | "noir"
  | "documentary";

export const LIGHTING_STYLES: LightingStyle[] = [
  "golden_hour", "studio", "corporate", "luxury_apple", "cyberpunk", "natural",
  "soft_window", "blue_hour", "neon", "moody", "noir", "documentary",
];

/** Baseline lighting per director mode — the style a shot defaults to before the color-script
 * phase nudges it (e.g. a "dark" phase pulls toward noir/moody, "warm" toward golden_hour). */
const MODE_BASELINE: Record<DirectorModeId, LightingStyle> = {
  apple: "studio",
  luxury: "luxury_apple",
  sarion: "documentary",
  business: "corporate",
  minimal: "soft_window",
  mrwhosetheboss: "cyberpunk",
  futurepedia: "neon",
  aliabdaal: "natural",
};

const PHASE_NUDGE: Partial<Record<ColorPhase, LightingStyle>> = {
  dark: "noir",
  warm: "golden_hour",
  cool: "blue_hour",
  neon: "neon",
};

/**
 * Picks one shot's lighting style: the director mode's baseline, nudged toward the current
 * color-script phase so lighting stays consistent with the video's overall grading arc rather
 * than picked independently per shot (that consistency is exactly what `ContinuityEngine`
 * later checks for).
 */
export function directLighting(modeId: DirectorModeId, phase: ColorPhase): LightingStyle {
  return PHASE_NUDGE[phase] ?? MODE_BASELINE[modeId] ?? "natural";
}

export function isValidLightingStyle(value: unknown): value is LightingStyle {
  return typeof value === "string" && (LIGHTING_STYLES as string[]).includes(value);
}
