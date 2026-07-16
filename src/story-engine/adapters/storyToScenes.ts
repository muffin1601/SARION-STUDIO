import type { Layer, Scene, SceneRole } from "../../types";
import type { Beat, NarrativePurpose, StoryDocument, VisualSuggestion } from "../types";

/**
 * One-way bridge: StoryDocument -> the existing Scene[]/Layer[] shape from
 * `src/types/index.ts`. This is the ONLY place the Story Engine touches
 * anything rendering-related, and it does so purely by constructing data the
 * unmodified renderer already knows how to consume — `Scene.transitionInPresetId`
 * already matches TransitionOverlay's preset ids, `Layer.type` values already
 * match LayerRenderer's switch, and `Layer.animation.enter` already accepts
 * any id from presets/animationPresets.json. Nothing in `src/remotion/` or
 * `src/types/index.ts` needed to change for story.json to become renderable.
 *
 * Output still needs a pass through `engine/resolveSceneAssets.ts` (unchanged)
 * before rendering, exactly like Phase-1 scenes do — this adapter emits asset
 * NAMES (`logoBadge.props.brand`), not resolved paths.
 */
const PURPOSE_TO_ROLE: Record<NarrativePurpose, SceneRole> = {
  hook: "hook",
  problem: "problem",
  why: "explanation",
  proof: "proof",
  demo: "demo",
  comparison: "comparison",
  result: "explanation",
  cta: "cta",
};

export function storyToScenes(story: StoryDocument, fps: number): Scene[] {
  return story.beats.map((beat) => beatToScene(beat, fps));
}

function beatToScene(beat: Beat, fps: number): Scene {
  const startFrame = Math.round(beat.start * fps);
  const endFrame = Math.round(beat.end * fps);

  const headlineLayer: Layer = {
    id: "headline",
    type: "text",
    props: { text: beat.headline },
    animation: { enter: beat.motion.animationPresetId },
  };

  return {
    id: beat.id,
    role: PURPOSE_TO_ROLE[beat.purpose],
    startFrame,
    durationFrames: Math.max(endFrame - startFrame, Math.round(0.5 * fps)),
    voStart: beat.start,
    voEnd: beat.end,
    headline: beat.headline,
    transcriptText: beat.headline,
    transitionInPresetId: beat.transitionInPresetId,
    layers: [headlineLayer, ...suggestionsToLayers(beat.suggestedAssets, beat.motion.animationPresetId)],
  };
}

function suggestionsToLayers(suggestions: VisualSuggestion[], enterPreset: string): Layer[] {
  const logoNames = suggestions.filter((s) => s.assetType === "logo" || s.assetType === "brand").map((s) => s.assetName);
  const otherNames = suggestions.filter((s) => s.assetType !== "logo" && s.assetType !== "brand");

  const layers: Layer[] = [];

  if (logoNames.length > 1) {
    layers.push({
      id: "brand-cascade",
      type: "iconCascade",
      props: { brands: logoNames },
      transform: { y: 15 },
      animation: { enter: enterPreset },
    });
  } else if (logoNames.length === 1) {
    layers.push({
      id: "brand-badge",
      type: "logoBadge",
      props: { brand: logoNames[0] },
      transform: { y: 15 },
      animation: { enter: enterPreset },
    });
  }

  // Everything else (money/icon/chart/particle suggestions) that LayerRenderer
  // doesn't have a bespoke primitive for yet gets a labeled glass card — a
  // real, visible layer rather than silently dropping the suggestion.
  for (const s of otherNames) {
    if (s.assetType === "chart") {
      layers.push({
        id: `chart-${s.assetName}`,
        type: "chart",
        props: { brands: logoNames.length ? logoNames : [s.assetName] },
        transform: { y: 10 },
        animation: { enter: "slideUp" },
      });
    } else {
      layers.push({
        id: `asset-${s.assetName}`,
        type: "glassCard",
        props: { text: s.assetName },
        transform: { y: 30 },
        animation: { enter: enterPreset },
      });
    }
  }

  return layers;
}
