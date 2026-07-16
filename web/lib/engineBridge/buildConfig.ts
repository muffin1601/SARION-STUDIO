import fs from "fs";
import { STUDIO_ROOT } from "./paths";
import { configPath, directionPath, getWizardAnswers, storyPath } from "./projects";

// Real, unmodified Phase 1/2/3 functions — this mirrors cli/buildFromStory.ts
// exactly (same imports, same calls), just invoked from a web request.
import { storyToScenes } from "@engine/story-engine/adapters/storyToScenes";
import { resolveSceneAssets } from "@engine/engine/resolveSceneAssets";
import { createDefaultAssetEngine } from "@engine/asset-engine/AssetEngine";
import { composeProject } from "@engine/composition-engine/RenderPlanner";
import { readAssetOverrides, validateAssetOverrides } from "./assetOverrides";
import { readAssetChecklist, readChecklistStatus } from "./assetChecklist";
import { readProductionBlueprint } from "./production";
import { readGenerationQueue, readUnifiedAssets } from "./generation";
import { readVisualMemory } from "./visualMemory";
import { prioritizeBeatBackground } from "@engine/asset-resolver/AssetPrioritizer";
import { bindGeneratedShotsToScene } from "@engine/asset-resolver/SceneAssetBinder";
import type { ProjectConfig } from "@engine/types";
import type { StoryDocument } from "@engine/story-engine/types";
import type { DirectionDocument } from "@engine/director/types";

/**
 * Turns a project's story.json into project.config.json — the exact shape
 * `GenericComposition` (unmodified, Phase 1) already knows how to render.
 * This is the "Step 6/7: Preview & Export" precondition.
 */
export function buildProjectConfig(projectId: string): ProjectConfig {
  const answers = getWizardAnswers(projectId);
  if (!answers) throw new Error(`Project "${projectId}" not found`);
  if (!fs.existsSync(storyPath(projectId))) throw new Error("story.json not found — run analysis first");
  if (!answers.voiceoverFile) throw new Error("No voiceover uploaded");

  const story: StoryDocument = JSON.parse(fs.readFileSync(storyPath(projectId), "utf-8"));

  const assetEngine = createDefaultAssetEngine(STUDIO_ROOT);
  assetEngine.reindex();

  // Verified, real bug this closes: rebuilding always re-derived every layer's assetRef from
  // story.json's AI suggestions, silently discarding anything a founder had explicitly picked
  // in the Inspector's Assets tab. Overrides are the durable record of that choice — checked
  // first, before the Asset Engine ever gets a say (see resolveSceneAssets.ts's priority list).
  const overrides = validateAssetOverrides(readAssetOverrides(projectId));

  let scenes = storyToScenes(story, answers.fps);
  scenes = resolveSceneAssets(scenes, assetEngine, answers.themeId, overrides);

  // Composition Engine: turns uploaded checklist assets (Phase 2) into real layers on top of
  // the Phase 1 scenes above, and finally wires the Story/Director's real camera decisions into
  // `motionDirective` — previously computed but never applied (see composition-engine/CameraPlanner.ts).
  const checklist = readAssetChecklist(answers.projectId);
  const checklistStatus = readChecklistStatus(answers.projectId);
  const direction = readDirection(answers.projectId) as DirectionDocument | null;
  const composed = composeProject(scenes, story, answers.fps, checklist, checklistStatus, direction);
  scenes = composed.scenes;

  // Phase 5.1: fold approved/reused generated video shots into each beat's background zone —
  // a real, additive no-op for any project without a production blueprint (every Phase 1/2-only
  // project renders exactly as before). An uploaded checklist background always wins outright
  // (already composited above by `composeProject`), so this only ever fills a gap, never
  // competes with or duplicates it.
  const blueprint = readProductionBlueprint(answers.projectId);
  if (blueprint) {
    const queue = readGenerationQueue(answers.projectId);
    const unifiedAssets = readUnifiedAssets(answers.projectId);
    const visualMemory = readVisualMemory(answers.projectId);

    scenes = scenes.map((scene) => {
      const generateShots = (blueprint.shotsByBeat[scene.id] ?? []).filter((s) => s.decision.action === "generate");
      if (generateShots.length === 0) return scene;

      const resolution = prioritizeBeatBackground(checklist?.items ?? [], scene.id, checklistStatus, generateShots, queue, unifiedAssets, visualMemory);
      if (resolution.uploadedPublicPath) return scene; // already composited by composeProject above

      const generatedLayers = bindGeneratedShotsToScene(resolution.shotResolutions);
      if (generatedLayers.length === 0) return scene;

      return { ...scene, layers: [...generatedLayers, ...scene.layers] };
    });
  }

  const config: ProjectConfig = {
    meta: {
      id: answers.projectId,
      name: answers.projectName,
      format: answers.format,
      aspectRatio: answers.aspectRatio,
      fps: answers.fps,
      resolution: answers.resolution,
      themeId: answers.themeId,
      motionPackId: answers.motionPackId,
      captionStyleId: answers.captionStyleId,
    },
    scenes,
    audio: {
      voiceoverFile: answers.voiceoverFile,
      sfxCues: composed.audio.sfxCues,
      musicFile: composed.audio.musicFile,
      musicDucking: composed.audio.musicDucking,
    },
  };

  fs.writeFileSync(configPath(projectId), JSON.stringify(config, null, 2));
  return config;
}

export function readProjectConfig(projectId: string): ProjectConfig | null {
  if (!fs.existsSync(configPath(projectId))) return null;
  const raw = fs.readFileSync(configPath(projectId), "utf-8");
  try {
    return JSON.parse(raw);
  } catch (err) {
    // A raw, uncaught SyntaxError here crashes every route that reads config with a bare,
    // bodyless 500 (verified live against /preview) — this turns it into a real Error with
    // a message every calling route's own try/catch can already surface to the client.
    throw new Error(`project.config.json for "${projectId}" is corrupted and could not be parsed: ${err instanceof Error ? err.message : String(err)}`);
  }
}

export function writeProjectConfig(projectId: string, config: ProjectConfig): void {
  fs.writeFileSync(configPath(projectId), JSON.stringify(config, null, 2));
}

/** Re-derives each scene's `startFrame` from cumulative `durationFrames`, in array order. */
function relayoutScenes(scenes: ProjectConfig["scenes"]): ProjectConfig["scenes"] {
  let cursor = 0;
  return scenes.map((scene) => {
    const relaid = { ...scene, startFrame: cursor };
    cursor += scene.durationFrames;
    return relaid;
  });
}

export function updateScene(
  projectId: string,
  sceneId: string,
  patch: Partial<
    Pick<
      ProjectConfig["scenes"][number],
      | "durationFrames"
      | "headline"
      | "subtitle"
      | "role"
      | "transitionInPresetId"
      | "motionDirective"
      | "effects"
      | "visible"
      | "locked"
      | "notes"
    >
  >
): ProjectConfig {
  const config = readProjectConfig(projectId);
  if (!config) throw new Error(`project.config.json not found for "${projectId}"`);

  const idx = config.scenes.findIndex((s) => s.id === sceneId);
  if (idx === -1) throw new Error(`Scene "${sceneId}" not found`);

  if (patch.durationFrames !== undefined && patch.durationFrames < 1) {
    throw new Error("durationFrames must be at least 1");
  }

  const scenes = config.scenes.map((s) => (s.id === sceneId ? { ...s, ...patch } : s));
  const relaid = relayoutScenes(scenes);
  const updated: ProjectConfig = { ...config, scenes: relaid };
  writeProjectConfig(projectId, updated);
  return updated;
}

export function reorderScenes(projectId: string, orderedSceneIds: string[]): ProjectConfig {
  const config = readProjectConfig(projectId);
  if (!config) throw new Error(`project.config.json not found for "${projectId}"`);

  if (orderedSceneIds.length !== config.scenes.length || new Set(orderedSceneIds).size !== orderedSceneIds.length) {
    throw new Error("orderedSceneIds must contain every existing scene id exactly once");
  }
  const byId = new Map(config.scenes.map((s) => [s.id, s]));
  const reordered = orderedSceneIds.map((id) => {
    const scene = byId.get(id);
    if (!scene) throw new Error(`Scene "${id}" not found`);
    return scene;
  });
  const relaid = relayoutScenes(reordered);
  const updated: ProjectConfig = { ...config, scenes: relaid };
  writeProjectConfig(projectId, updated);
  return updated;
}

export function splitScene(projectId: string, sceneId: string, atFrame: number): ProjectConfig {
  const config = readProjectConfig(projectId);
  if (!config) throw new Error(`project.config.json not found for "${projectId}"`);

  const idx = config.scenes.findIndex((s) => s.id === sceneId);
  if (idx === -1) throw new Error(`Scene "${sceneId}" not found`);
  const scene = config.scenes[idx];

  const localFrame = atFrame - scene.startFrame;
  if (localFrame <= 0 || localFrame >= scene.durationFrames) {
    throw new Error("Split point must fall strictly inside the scene");
  }

  const firstDuration = localFrame;
  const secondDuration = scene.durationFrames - localFrame;
  const voSplit = scene.voStart + (scene.voEnd - scene.voStart) * (localFrame / scene.durationFrames);

  const first = { ...scene, durationFrames: firstDuration, voEnd: voSplit };
  const second = {
    ...scene,
    id: `${scene.id}-split-${Date.now().toString(36)}`,
    durationFrames: secondDuration,
    voStart: voSplit,
    layers: scene.layers.map((l) => ({ ...l, id: `${l.id}-b` })),
  };

  const scenes = [...config.scenes.slice(0, idx), first, second, ...config.scenes.slice(idx + 1)];
  const relaid = relayoutScenes(scenes);
  const updated: ProjectConfig = { ...config, scenes: relaid };
  writeProjectConfig(projectId, updated);
  return updated;
}

export function deleteScene(projectId: string, sceneId: string): ProjectConfig {
  const config = readProjectConfig(projectId);
  if (!config) throw new Error(`project.config.json not found for "${projectId}"`);

  if (config.scenes.length <= 1) {
    throw new Error("Cannot delete the only remaining scene");
  }
  if (!config.scenes.some((s) => s.id === sceneId)) {
    throw new Error(`Scene "${sceneId}" not found`);
  }

  const scenes = config.scenes.filter((s) => s.id !== sceneId);
  const relaid = relayoutScenes(scenes);
  const updated: ProjectConfig = { ...config, scenes: relaid };
  writeProjectConfig(projectId, updated);
  return updated;
}

/** Clones a scene, inserted immediately after the source — the real, minimal implementation
 * behind the Copilot's "generate new scene" intent. A full transcript-driven regeneration
 * would require re-running the whole Story Engine pipeline, which is out of scope for a
 * single conversational turn; duplicating a real scene (with fresh scene/layer ids) is an
 * honest, immediately-useful starting point the user can then edit further. */
export function duplicateScene(projectId: string, sourceSceneId: string): ProjectConfig {
  const config = readProjectConfig(projectId);
  if (!config) throw new Error(`project.config.json not found for "${projectId}"`);

  const idx = config.scenes.findIndex((s) => s.id === sourceSceneId);
  if (idx === -1) throw new Error(`Scene "${sourceSceneId}" not found`);
  const source = config.scenes[idx];

  const suffix = Date.now().toString(36);
  const duplicate = {
    ...source,
    id: `${source.id}-copy-${suffix}`,
    layers: source.layers.map((l) => ({ ...l, id: `${l.id}-copy-${suffix}` })),
  };

  const scenes = [...config.scenes.slice(0, idx + 1), duplicate, ...config.scenes.slice(idx + 1)];
  const relaid = relayoutScenes(scenes);
  const updated: ProjectConfig = { ...config, scenes: relaid };
  writeProjectConfig(projectId, updated);
  return updated;
}

/** Updates one layer within one scene — used by Properties/Motion/Typography/Camera-adjacent
 * per-layer controls (transform, animation preset, safe-area opt-out, delay, emphasis). */
export function updateLayer(
  projectId: string,
  sceneId: string,
  layerId: string,
  patch: Partial<Pick<ProjectConfig["scenes"][number]["layers"][number], "transform" | "animation" | "delayFrames" | "respectSafeArea" | "emphasis" | "props">>
): ProjectConfig {
  const config = readProjectConfig(projectId);
  if (!config) throw new Error(`project.config.json not found for "${projectId}"`);

  const scene = config.scenes.find((s) => s.id === sceneId);
  if (!scene) throw new Error(`Scene "${sceneId}" not found`);
  if (!scene.layers.some((l) => l.id === layerId)) throw new Error(`Layer "${layerId}" not found in scene "${sceneId}"`);

  const scenes = config.scenes.map((s) =>
    s.id !== sceneId
      ? s
      : { ...s, layers: s.layers.map((l) => (l.id === layerId ? { ...l, ...patch, transform: { ...l.transform, ...patch.transform } } : l)) }
  );
  const updated: ProjectConfig = { ...config, scenes };
  writeProjectConfig(projectId, updated);
  return updated;
}

/** Merges a Typography-tab patch onto the project's caption style override (never touches the shared preset JSON file). */
export function updateCaptionStyleOverride(projectId: string, patch: Partial<ProjectConfig["meta"]["captionStyleOverride"]>): ProjectConfig {
  const config = readProjectConfig(projectId);
  if (!config) throw new Error(`project.config.json not found for "${projectId}"`);

  const updated: ProjectConfig = {
    ...config,
    meta: { ...config.meta, captionStyleOverride: { ...config.meta.captionStyleOverride, ...patch } },
  };
  writeProjectConfig(projectId, updated);
  return updated;
}

/** Updates project-level audio settings (music ducking, per-cue fades) — the Audio tab's mutation surface. */
export function updateAudioSettings(
  projectId: string,
  patch: Partial<Pick<ProjectConfig["audio"], "musicDucking">> & { sfxCuePatch?: { index: number; fadeInFrames?: number; fadeOutFrames?: number; volume?: number } }
): ProjectConfig {
  const config = readProjectConfig(projectId);
  if (!config) throw new Error(`project.config.json not found for "${projectId}"`);

  let sfxCues = config.audio.sfxCues;
  if (patch.sfxCuePatch) {
    const { index, ...cuePatch } = patch.sfxCuePatch;
    if (index < 0 || index >= sfxCues.length) throw new Error(`sfxCue index ${index} out of range`);
    sfxCues = sfxCues.map((cue, i) => (i === index ? { ...cue, ...cuePatch } : cue));
  }

  const updated: ProjectConfig = {
    ...config,
    audio: { ...config.audio, ...(patch.musicDucking !== undefined ? { musicDucking: patch.musicDucking } : {}), sfxCues },
  };
  writeProjectConfig(projectId, updated);
  return updated;
}

export function readDirection(projectId: string) {
  if (!fs.existsSync(directionPath(projectId))) return null;
  const raw = fs.readFileSync(directionPath(projectId), "utf-8");
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new Error(`direction.json for "${projectId}" is corrupted and could not be parsed: ${err instanceof Error ? err.message : String(err)}`);
  }
}
