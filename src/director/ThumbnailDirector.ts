import { clampToSafeArea, DEFAULT_SAFE_MARGINS } from "../motion-engine/SafeAreaEngine";
import type { DirectorModeProfile } from "./CreativeDirector";
import type { DirectorBeatInput, ThumbnailConcept } from "./types";

const COMPOSITION_BY_MODE: Record<string, ThumbnailConcept["composition"]> = {
  apple: "centered",
  minimal: "centered",
  luxury: "centered",
  business: "ruleOfThirds",
  aliabdaal: "ruleOfThirds",
  mrwhosetheboss: "diagonal",
  futurepedia: "diagonal",
  sarion: "ruleOfThirds",
};

const NEGATIVE_SPACE_BY_MODE: Record<string, number> = {
  apple: 55,
  minimal: 60,
  luxury: 50,
  business: 35,
  aliabdaal: 35,
  mrwhosetheboss: 20,
  futurepedia: 20,
  sarion: 25,
};

function shortHookText(headline: string): string {
  const words = headline.split(/\s+/).filter(Boolean);
  return words.slice(0, 4).join(" ");
}

/**
 * Generates a thumbnail CONCEPT (composition, focal point, copy, emotion,
 * contrast strategy, negative space, safe crop) from the hook beat — the
 * beat that already carries the video's strongest hook type and highest
 * emotional intensity is, by construction, the beat most likely to make a
 * compelling thumbnail. Reuses the Motion Engine's SafeAreaEngine (Phase 4)
 * for the crop note rather than re-deriving safe-margin math.
 */
export function directThumbnail(beats: DirectorBeatInput[], mode: DirectorModeProfile): ThumbnailConcept {
  const hookBeat = beats.find((b) => b.purpose === "hook") ?? beats[0];
  const focalAsset = hookBeat?.suggestedAssetNames[0];

  const safeBox = clampToSafeArea(
    { id: "thumbnail-text", xPercent: 50, yPercent: 78, widthPercent: 90, heightPercent: 24 },
    DEFAULT_SAFE_MARGINS
  );

  return {
    composition: COMPOSITION_BY_MODE[mode.id] ?? "ruleOfThirds",
    focalPoint: focalAsset ?? hookBeat?.headline ?? "hook",
    text: hookBeat ? shortHookText(hookBeat.headline) : "",
    emotion: hookBeat?.dominantEmotion ?? "curiosity",
    contrastStrategy:
      mode.typography.emphasisStyle === "glow"
        ? "bright glowing subject against a dark background"
        : "high-saturation subject against a desaturated background",
    negativeSpacePercent: NEGATIVE_SPACE_BY_MODE[mode.id] ?? 30,
    safeCropNote: `Keep primary text/logo within ${safeBox.widthPercent.toFixed(0)}% width x ${safeBox.heightPercent.toFixed(0)}% height, centered at (${safeBox.xPercent.toFixed(0)}%, ${safeBox.yPercent.toFixed(0)}%) — clear of platform UI overlays (mute button, profile icon, progress bar).`,
  };
}
