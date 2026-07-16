import type { BrandProfile, DirectorBeatInput } from "../types";

export function beat(overrides: Partial<DirectorBeatInput>): DirectorBeatInput {
  return {
    id: "beat-1",
    purpose: "problem",
    start: 0,
    end: 3,
    dominantEmotion: "neutral",
    intensity: 0.5,
    pace: "medium",
    headline: "SOME HEADLINE HERE",
    hookType: undefined,
    cameraType: "push",
    cameraSpeed: "medium",
    animationPresetId: "slideUp",
    motionIntensity: "standard",
    suggestedAssetNames: ["ChatGPT"],
    patternInterruptCount: 1,
    ...overrides,
  };
}

export function makeBeats(n: number, overrides: (i: number) => Partial<DirectorBeatInput> = () => ({})): DirectorBeatInput[] {
  return Array.from({ length: n }, (_, i) =>
    beat({ id: `beat-${i + 1}`, start: i * 3, end: i * 3 + 3, purpose: i === 0 ? "hook" : i === n - 1 ? "cta" : "problem", ...overrides(i) })
  );
}

export const TEST_BRAND: BrandProfile = {
  name: "SARION",
  primaryColor: "#3EA6FF",
  accentColor: "#00E5FF",
  fontHeading: "Poppins",
  fontBody: "Inter",
  logoAssetName: "SARION",
  allowedMotionFeels: ["tech", "glow"],
};
