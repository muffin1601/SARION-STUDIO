import type { CopilotAction, CopilotContext, CopilotPlan } from "./types";

export interface PlannerResult {
  actions: CopilotAction[];
  warnings: string[];
}

function sceneIdOf(action: CopilotAction): string | null {
  if ("sceneId" in action) return action.sceneId;
  return null;
}

/**
 * Resolves a validated `CopilotPlan`'s actions against real project context: fills in "the
 * selected scene" when Gemini omitted a sceneId it could infer, drops any action referencing
 * a scene/layer id that doesn't actually exist in this project (defense in depth beyond
 * ResponseValidator's structural checks — a scene could have been deleted between the
 * request and now), and orders `deleteScene` actions last so earlier actions in the same
 * plan can still safely reference a scene about to be removed.
 */
export function planActions(plan: CopilotPlan, context: CopilotContext): PlannerResult {
  const warnings: string[] = [];
  const knownSceneIds = new Set(context.scenes.map((s) => s.id));
  // Layer ids aren't in CopilotContext (kept compact) — `updateLayer` itself throws if a
  // layerId doesn't exist, and the executor surfaces that as a normal per-action error.
  const resolved: CopilotAction[] = [];

  for (const action of plan.actions) {
    let candidate = action;

    if ("sceneId" in candidate && !candidate.sceneId && context.selection.sceneId) {
      candidate = { ...candidate, sceneId: context.selection.sceneId } as CopilotAction;
    }

    const sceneId = sceneIdOf(candidate);
    if (sceneId !== null && !knownSceneIds.has(sceneId)) {
      warnings.push(`Skipped ${candidate.type}: scene "${sceneId}" doesn't exist in this project.`);
      continue;
    }

    if (candidate.type === "reorderScenes") {
      const missing = candidate.orderedSceneIds.filter((id) => !knownSceneIds.has(id));
      if (missing.length > 0) {
        warnings.push(`Skipped reorderScenes: unknown scene id(s) ${missing.join(", ")}.`);
        continue;
      }
    }

    resolved.push(candidate);
  }

  const deletes = resolved.filter((a) => a.type === "deleteScene");
  const rest = resolved.filter((a) => a.type !== "deleteScene");

  return { actions: [...rest, ...deletes], warnings };
}
