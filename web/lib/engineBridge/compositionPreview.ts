import fs from "fs";
import { storyPath, getWizardAnswers } from "./projects";
import { readAssetChecklist, readChecklistStatus } from "./assetChecklist";
import { readProductionBlueprint } from "./production";
import { readGenerationQueue, readUnifiedAssets } from "./generation";
import { readVisualMemory } from "./visualMemory";
import { composeScene } from "@engine/composition-engine/SceneComposer";
import { prioritizeBeatBackground } from "@engine/asset-resolver/AssetPrioritizer";
import { bindGeneratedShotsToScene } from "@engine/asset-resolver/SceneAssetBinder";
import type { StoryDocument } from "@engine/story-engine/types";
import type { DirectionDocument } from "@engine/director/types";
import { directionPath } from "./projects";

export interface CompositionPreview {
  beatId: string;
  sceneIndex: number;
  durationFrames: number;
  transitionInPresetId: string;
  motionDirective: unknown;
  layers: Array<{
    id: string;
    type: string;
    zoneHint: string;
    startFrame: number;
    durationFrames: number | "full-scene";
    animationEnter?: string;
    animationExit?: string;
    transform: unknown;
    /** Where this layer's asset came from — "uploaded" for every checklist-driven layer this
     * preview already produced; generated layers additionally carry the resolving provider and
     * whether a human has explicitly approved it. Absent (not just false) means "not applicable"
     * (e.g. a particles layer with no file at all). */
    source?: "uploaded" | "generated_approved" | "generated_reused" | "visual_memory";
    provider?: string;
    approved?: boolean;
  }>;
}

/**
 * Runs the Composition Engine for a single beat WITHOUT requiring a full build (no voiceover
 * needed, unlike `buildProjectConfig`) — lets a user sanity-check composition decisions (layer
 * stack, timing, camera, transitions) before recording narration or exporting. Real data, not a
 * pixel-accurate canvas — the actual Remotion player already provides real pixels once a full
 * build exists.
 */
export function previewSceneComposition(projectId: string, beatId: string): CompositionPreview {
  const answers = getWizardAnswers(projectId);
  if (!answers) throw new Error(`Project "${projectId}" not found`);
  if (!fs.existsSync(storyPath(projectId))) throw new Error("story.json not found — run analysis first");

  const story: StoryDocument = JSON.parse(fs.readFileSync(storyPath(projectId), "utf-8"));
  const beat = story.beats.find((b) => b.id === beatId);
  if (!beat) throw new Error(`Beat "${beatId}" not found`);
  const sceneIndex = story.beats.findIndex((b) => b.id === beatId) + 1;

  const checklist = readAssetChecklist(projectId);
  const status = readChecklistStatus(projectId);
  const direction: DirectionDocument | null = fs.existsSync(directionPath(projectId))
    ? JSON.parse(fs.readFileSync(directionPath(projectId), "utf-8"))
    : null;
  const beatDirection = direction?.beats.find((d) => d.beatId === beatId);

  const patch = composeScene(beat, answers.fps, checklist?.items ?? [], status, beatDirection);
  const sceneDurationFrames = Math.max(Math.round((beat.end - beat.start) * answers.fps), Math.round(0.5 * answers.fps));

  const checklistLayers = patch.layers.map((l) => ({
    id: l.id,
    type: l.type,
    zoneHint: l.id.startsWith("transition-") ? "overlay (tail)" : "checklist-asset",
    startFrame: l.startFrame ?? 0,
    durationFrames: l.durationFrames ?? ("full-scene" as const),
    animationEnter: l.animation?.enter,
    animationExit: l.animation?.exit,
    transform: l.transform,
    source: l.type === "media" && l.props.src ? ("uploaded" as const) : undefined,
  }));

  // Phase 5.1: show what the same beat's generated shots would resolve to, so the preview
  // matches what `buildProjectConfig` actually binds at build time — a no-op when there's no
  // blueprint or the beat's shots are all reuse/upload decisions (nothing to generate).
  const blueprint = readProductionBlueprint(projectId);
  const generatedLayers: CompositionPreview["layers"] = [];
  if (blueprint) {
    const generateShots = (blueprint.shotsByBeat[beatId] ?? []).filter((s) => s.decision.action === "generate");
    if (generateShots.length > 0) {
      const queue = readGenerationQueue(projectId);
      const unifiedAssets = readUnifiedAssets(projectId);
      const visualMemory = readVisualMemory(projectId);
      const resolution = prioritizeBeatBackground(checklist?.items ?? [], beatId, status, generateShots, queue, unifiedAssets, visualMemory);
      if (!resolution.uploadedPublicPath) {
        const layers = bindGeneratedShotsToScene(resolution.shotResolutions);
        const bySourceShotId = new Map(resolution.shotResolutions.map((r) => [`generated-${r.shot.id}`, r.resolved]));
        for (const layer of layers) {
          const resolved = bySourceShotId.get(layer.id);
          generatedLayers.push({
            id: layer.id,
            type: layer.type,
            zoneHint: "generated-background",
            startFrame: layer.startFrame ?? 0,
            durationFrames: layer.durationFrames ?? "full-scene",
            transform: layer.transform,
            source: resolved?.source as CompositionPreview["layers"][number]["source"],
            provider: resolved?.provider,
            approved: resolved?.source === "generated_approved" ? true : resolved?.source === "generated_reused" ? false : undefined,
          });
        }
      }
    }
  }

  return {
    beatId,
    sceneIndex,
    durationFrames: sceneDurationFrames,
    transitionInPresetId: patch.transitionInPresetId,
    motionDirective: patch.motionDirective,
    layers: [...generatedLayers, ...checklistLayers],
  };
}
