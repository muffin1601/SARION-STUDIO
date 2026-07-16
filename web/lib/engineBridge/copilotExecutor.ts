import type { CopilotAction } from "@engine/copilot/types";
import type { ProjectConfig } from "@engine/types";
import {
  deleteScene,
  duplicateScene,
  reorderScenes,
  splitScene,
  updateAudioSettings,
  updateCaptionStyleOverride,
  updateLayer,
  updateScene,
  readProjectConfig,
} from "./buildConfig";
import { logEvent } from "./telemetry";

export interface ExecutedAction {
  action: CopilotAction;
  ok: boolean;
  error?: string;
}

export interface CopilotApplyResult {
  config: ProjectConfig;
  executed: ExecutedAction[];
}

/**
 * The ONLY place a Gemini-originated action turns into a real mutation. Every branch calls
 * an existing, already-tested engineBridge function — identical to what the human Inspector
 * calls — nothing here writes to `project.config.json` directly.
 */
function applyOne(projectId: string, action: CopilotAction): ProjectConfig {
  switch (action.type) {
    case "updateScene":
      return updateScene(projectId, action.sceneId, action.patch as Parameters<typeof updateScene>[2]);
    case "updateLayer":
      return updateLayer(projectId, action.sceneId, action.layerId, action.patch as Parameters<typeof updateLayer>[3]);
    case "reorderScenes":
      return reorderScenes(projectId, action.orderedSceneIds);
    case "splitScene":
      return splitScene(projectId, action.sceneId, action.atFrame);
    case "deleteScene":
      return deleteScene(projectId, action.sceneId);
    case "updateCaptionStyleOverride":
      return updateCaptionStyleOverride(projectId, action.patch as Parameters<typeof updateCaptionStyleOverride>[1]);
    case "updateAudioSettings":
      return updateAudioSettings(projectId, action.patch as Parameters<typeof updateAudioSettings>[1]);
    case "duplicateScene":
      return duplicateScene(projectId, action.sceneId);
  }
}

/** Applies a full accepted plan (or an already-filtered subset, for "Apply Individually"),
 * in order — a `deleteScene` failing partway through still leaves every prior action's
 * result persisted (each `applyOne` call writes to disk immediately, same as the Inspector). */
export function applyCopilotPlan(projectId: string, actions: CopilotAction[]): CopilotApplyResult {
  const executed: ExecutedAction[] = [];
  let config: ProjectConfig | null = null;

  for (const action of actions) {
    try {
      config = applyOne(projectId, action);
      executed.push({ action, ok: true });
      logEvent(projectId, {
        type: "edit",
        source: "copilot",
        action: action.type,
        sceneId: "sceneId" in action ? action.sceneId : undefined,
        layerId: "layerId" in action ? action.layerId : undefined,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      executed.push({ action, ok: false, error: message });
      logEvent(projectId, { type: "error", context: `copilotExecutor:${action.type}`, message });
    }
  }

  const failedActions = executed.filter((e) => !e.ok).length;
  logEvent(projectId, { type: "copilot_apply", actionCount: actions.length, failedActions });

  if (!config) {
    // Either an empty (suggestions-only) plan, or every action failed — either way, return
    // the project's current on-disk state rather than throwing.
    config = readProjectConfig(projectId);
    if (!config) throw new Error(`project.config.json not found for "${projectId}"`);
  }
  return { config, executed };
}
