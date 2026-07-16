import type { Scene } from "../types";
import type { Beat, StoryDocument } from "../story-engine/types";
import type { DirectionDocument } from "../director/types";
import type { AssetChecklist, ChecklistStatusMap } from "../asset-engine/AssetChecklist";
import { CATEGORY_RULES } from "./CategoryRules";
import { resolveAsset } from "./AssetSelector";
import { composeScene } from "./SceneComposer";
import { planAudio, type AudioPlan } from "./AudioPlanner";

export interface CompositionResult {
  scenes: Scene[];
  audio: AudioPlan;
}

/**
 * Top-level Composition Engine entry point, called once from `buildProjectConfig` after the
 * existing `storyToScenes`/`resolveSceneAssets` pipeline (both unchanged). Enriches each scene
 * with checklist-driven layers + a real camera directive, and produces a real project-wide
 * audio plan from uploaded SFX/music checklist items.
 */
export function composeProject(scenes: Scene[], story: StoryDocument, fps: number, checklist: AssetChecklist | null, status: ChecklistStatusMap, direction: DirectionDocument | null): CompositionResult {
  const items = checklist?.items ?? [];
  const beatById = new Map<string, Beat>(story.beats.map((b) => [b.id, b]));
  const directionByBeatId = new Map((direction?.beats ?? []).map((d) => [d.beatId, d]));

  const composedScenes = scenes.map((scene) => {
    const beat = beatById.get(scene.id);
    if (!beat) return scene; // defensive — every scene id comes from a beat id via storyToScenes

    const patch = composeScene(beat, fps, items, status, directionByBeatId.get(scene.id));
    return {
      ...scene,
      // Phase 1 layers (headline + any suggestedAssets-driven logoBadge/iconCascade/chart from
      // resolveSceneAssets) are kept first, unchanged — checklist-driven layers are appended
      // after them, never replacing existing behavior.
      layers: [...scene.layers, ...patch.layers],
      motionDirective: patch.motionDirective,
      transitionInPresetId: patch.transitionInPresetId,
    };
  });

  const audioItems = items
    .filter((i) => CATEGORY_RULES[i.category].isAudio)
    .map((item) => ({ item, resolved: resolveAsset(item, status) }))
    .filter((x): x is { item: (typeof x)["item"]; resolved: NonNullable<(typeof x)["resolved"]> } => x.resolved !== null);

  const audio = planAudio(audioItems, fps);

  return { scenes: composedScenes, audio };
}
