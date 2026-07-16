import type { CopilotIntent, CopilotPlan } from "./types";

/** Gemini decides the intent (this module never guesses/classifies from text itself —
 * that would be exactly the rule-based NLU this Gemini-backed Copilot replaces). This
 * module's job is purely to interpret an already-validated intent for the rest of the
 * pipeline: whether it needs a scene selected, and a human-readable label for the panel. */

export const INTENT_LABELS: Record<CopilotIntent, string> = {
  edit_scene: "Edit Scene",
  edit_motion: "Edit Motion",
  edit_camera: "Edit Camera",
  edit_assets: "Edit Assets",
  edit_typography: "Edit Typography",
  edit_audio: "Edit Audio",
  edit_lighting: "Edit Lighting",
  edit_director: "Edit Director",
  edit_timeline: "Edit Timeline",
  generate_scene: "Generate New Scene",
};

const SCENE_SCOPED_INTENTS = new Set<CopilotIntent>([
  "edit_scene",
  "edit_motion",
  "edit_camera",
  "edit_lighting",
  "edit_director",
]);

export function intentRequiresSceneSelection(intent: CopilotIntent): boolean {
  return SCENE_SCOPED_INTENTS.has(intent);
}

/** Surfaces a plain-language description of what a validated plan will do, for the
 * panel's preview header (e.g. "Edit Motion — 2 actions"). */
export function describePlan(plan: CopilotPlan): string {
  const label = INTENT_LABELS[plan.intent];
  const count = plan.actions.length;
  if (count === 0) return `${label} — suggestions only, no changes proposed`;
  return `${label} — ${count} action${count === 1 ? "" : "s"} proposed`;
}
