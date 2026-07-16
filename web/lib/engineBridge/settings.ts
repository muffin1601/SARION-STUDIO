import fs from "fs";
import { STUDIO_SETTINGS_PATH } from "./paths";

export interface StudioSettings {
  defaultThemeId: string;
  defaultMotionPackId: string;
  defaultCaptionStyleId: string;
  defaultDirectorModeId: string;
  brandPrimaryColor: string;
  brandAccentColor: string;
  brandFontHeading: string;
  brandFontBody: string;
  outputFolder: string;
  /** Copilot settings — the API key itself is intentionally NOT here; it's read only from
   * `process.env.GEMINI_API_KEY` (see src/copilot/README.md), never persisted to this file. */
  copilotModel: string;
  copilotTemperature: number;
  copilotMaxTokens: number;
  copilotStreaming: boolean;
  copilotSystemPromptOverride?: string;
  /** Phase 4 Generation Engine settings — real, persisted, consumed by `GenerationRetryManager`. */
  generationMaxRetries: number;
  generationScoreThreshold: number;
  /** Phase 5 — real, persisted, consumed by `ProviderRouter`/`ProviderSelector`. */
  providerRoutingMode: import("@engine/provider-layer/types").RoutingMode;
}

const DEFAULTS: StudioSettings = {
  defaultThemeId: "sarion",
  defaultMotionPackId: "premium-motion",
  defaultCaptionStyleId: "sarion",
  defaultDirectorModeId: "sarion",
  brandPrimaryColor: "#3EA6FF",
  brandAccentColor: "#00E5FF",
  brandFontHeading: "Poppins",
  brandFontBody: "Inter",
  outputFolder: "projects/<id>/renders",
  copilotModel: "gemini-2.0-flash",
  copilotTemperature: 0.6,
  copilotMaxTokens: 2048,
  copilotStreaming: true,
  generationMaxRetries: 3,
  generationScoreThreshold: 70,
  providerRoutingMode: "balanced",
};

export function getSettings(): StudioSettings {
  if (!fs.existsSync(STUDIO_SETTINGS_PATH)) return DEFAULTS;
  return { ...DEFAULTS, ...JSON.parse(fs.readFileSync(STUDIO_SETTINGS_PATH, "utf-8")) };
}

export function saveSettings(patch: Partial<StudioSettings>): StudioSettings {
  const merged = { ...getSettings(), ...patch };
  fs.writeFileSync(STUDIO_SETTINGS_PATH, JSON.stringify(merged, null, 2));
  return merged;
}
