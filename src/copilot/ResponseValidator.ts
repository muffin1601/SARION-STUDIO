import { ACTION_REGISTRY, isKnownActionType } from "./actionRegistry";
import { COPILOT_INTENTS } from "./types";
import type { CopilotAction, CopilotIntent, CopilotPlan, CopilotResult, RawCopilotAction, RawCopilotPlanResponse } from "./types";

function invalid(message: string): CopilotResult<never> {
  return { ok: false, error: { kind: "invalid_response", message } };
}

/** Validates a single raw action against `ACTION_REGISTRY` — rejects unknown types,
 * missing required ids, and any patch key not explicitly whitelisted for that type. */
function validateAction(raw: RawCopilotAction, index: number): CopilotAction {
  if (!raw.type || typeof raw.type !== "string") {
    throw new Error(`actions[${index}] is missing a "type"`);
  }
  if (!isKnownActionType(raw.type)) {
    throw new Error(`actions[${index}] has unknown/disallowed type "${raw.type}"`);
  }
  const rule = ACTION_REGISTRY[raw.type];

  // sceneId is allowed to be omitted here (defaults to "") — Gemini may reasonably mean "the
  // currently selected scene" without naming it; ActionPlanner.ts resolves "" against the real
  // selection and drops the action if there's still nothing to resolve it to. layerId, by
  // contrast, is never inferred — it's required whenever the action type needs one.
  if (rule.requiresSceneId && raw.sceneId !== undefined && typeof raw.sceneId !== "string") {
    throw new Error(`actions[${index}] (${raw.type}) "sceneId" must be a string`);
  }
  if (rule.requiresLayerId && (!raw.layerId || typeof raw.layerId !== "string")) {
    throw new Error(`actions[${index}] (${raw.type}) requires a "layerId"`);
  }

  let patch: Record<string, unknown> = {};
  if (rule.patchKeys) {
    const rawPatch = raw.patch ?? {};
    if (typeof rawPatch !== "object" || Array.isArray(rawPatch)) {
      throw new Error(`actions[${index}] (${raw.type}) "patch" must be an object`);
    }
    for (const key of Object.keys(rawPatch)) {
      if (!rule.patchKeys.includes(key)) {
        throw new Error(`actions[${index}] (${raw.type}) patch key "${key}" is not allowed — allowed: ${rule.patchKeys.join(", ")}`);
      }
    }
    patch = rawPatch;
    if (Object.keys(patch).length === 0) {
      throw new Error(`actions[${index}] (${raw.type}) patch is empty — nothing to apply`);
    }
  }

  switch (raw.type) {
    case "updateScene":
      return { type: "updateScene", sceneId: raw.sceneId ?? "", patch };
    case "updateLayer":
      return { type: "updateLayer", sceneId: raw.sceneId ?? "", layerId: raw.layerId!, patch };
    case "reorderScenes":
      if (!Array.isArray(raw.orderedSceneIds) || raw.orderedSceneIds.some((id) => typeof id !== "string")) {
        throw new Error(`actions[${index}] (reorderScenes) requires "orderedSceneIds": string[]`);
      }
      return { type: "reorderScenes", orderedSceneIds: raw.orderedSceneIds };
    case "splitScene":
      if (typeof raw.atFrame !== "number") {
        throw new Error(`actions[${index}] (splitScene) requires a numeric "atFrame"`);
      }
      return { type: "splitScene", sceneId: raw.sceneId ?? "", atFrame: raw.atFrame };
    case "deleteScene":
      return { type: "deleteScene", sceneId: raw.sceneId ?? "" };
    case "updateCaptionStyleOverride":
      return { type: "updateCaptionStyleOverride", patch };
    case "updateAudioSettings":
      return { type: "updateAudioSettings", patch };
    case "duplicateScene":
      return { type: "duplicateScene", sceneId: raw.sceneId ?? "" };
  }
}

function validateIntent(intent: string | undefined): CopilotIntent {
  if (!intent || !COPILOT_INTENTS.includes(intent as CopilotIntent)) {
    throw new Error(`"intent" must be one of: ${COPILOT_INTENTS.join(", ")} (got "${intent}")`);
  }
  return intent as CopilotIntent;
}

/** Validates a raw Gemini JSON response into a safe `CopilotPlan`, or returns a typed error —
 * never throws past this boundary, and never lets an unrecognized shape reach the executor. */
export function validateCopilotResponse(raw: unknown): CopilotResult<CopilotPlan> {
  if (typeof raw !== "object" || raw === null) {
    return invalid("Response is not a JSON object");
  }
  const candidate = raw as RawCopilotPlanResponse;

  try {
    const intent = validateIntent(candidate.intent);

    if (typeof candidate.reasoning !== "string" || candidate.reasoning.trim().length === 0) {
      throw new Error('"reasoning" must be a non-empty string');
    }
    if (!Array.isArray(candidate.actions)) {
      throw new Error('"actions" must be an array (use an empty array for suggestion-only responses)');
    }
    const actions = candidate.actions.map((a, i) => validateAction(a, i));

    const suggestions = Array.isArray(candidate.suggestions) ? candidate.suggestions.filter((s) => typeof s === "string") : [];

    return { ok: true, data: { intent, reasoning: candidate.reasoning, actions, suggestions } };
  } catch (err) {
    return invalid(err instanceof Error ? err.message : "Unknown validation error");
  }
}
