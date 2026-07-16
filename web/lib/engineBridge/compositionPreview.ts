import fs from "fs";
import { storyPath, getWizardAnswers } from "./projects";
import { readAssetChecklist, readChecklistStatus } from "./assetChecklist";
import { composeScene } from "@engine/composition-engine/SceneComposer";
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

  return {
    beatId,
    sceneIndex,
    durationFrames: sceneDurationFrames,
    transitionInPresetId: patch.transitionInPresetId,
    motionDirective: patch.motionDirective,
    layers: patch.layers.map((l) => ({
      id: l.id,
      type: l.type,
      zoneHint: l.id.startsWith("transition-") ? "overlay (tail)" : "checklist-asset",
      startFrame: l.startFrame ?? 0,
      durationFrames: l.durationFrames ?? "full-scene",
      animationEnter: l.animation?.enter,
      animationExit: l.animation?.exit,
      transform: l.transform,
    })),
  };
}
