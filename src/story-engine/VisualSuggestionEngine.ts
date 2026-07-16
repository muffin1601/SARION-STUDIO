import type { AssetEngine } from "../asset-engine/AssetEngine";
import type { VisualSuggestion } from "./types";

/**
 * Given a beat's text ("ChatGPT costs $20"), asks the Asset Engine what
 * should visually back it — this is a thin, Node-side wrapper around
 * `AssetEngine.resolveFromTranscript()` (Phase 2), not a new resolution
 * strategy. Story Engine runs entirely at config-build time (same reasoning
 * as `engine/resolveSceneAssets.ts`: the Asset Engine needs `fs`, which the
 * Remotion browser bundle doesn't have), so this function never runs inside
 * a rendered frame.
 */
export function suggestVisuals(text: string, assetEngine: AssetEngine, limit = 4): VisualSuggestion[] {
  const resolved = assetEngine.resolveFromTranscript(text, limit);

  return resolved.map((r, i) => ({
    assetType: categoryToAssetType(r.asset.category),
    assetName: r.asset.name,
    role: i === 0 ? "primary" : i < resolved.length - 1 ? "supporting" : "background",
  }));
}

function categoryToAssetType(category: string): string {
  const map: Record<string, string> = {
    logos: "logo",
    branding: "brand",
    money: "money",
    icons: "icon",
    particles: "particle",
    charts: "chart",
    backgrounds: "background",
    glass: "glass",
    devices: "device",
    "3d": "device",
    lottie: "lottie",
    videos: "video",
    music: "music",
    sfx: "sfx",
    fonts: "font",
  };
  return map[category] ?? "icon";
}
