import { ACTION_REGISTRY } from "./actionRegistry";
import { COPILOT_INTENTS } from "./types";
import type { CopilotContext, CopilotSettings } from "./types";

const FEW_SHOT_EXAMPLES = `
Examples of user requests and the kind of plan they should produce (illustrative only —
always ground actual "actions" in the real sceneIds/layerIds given in CONTEXT below):

"Make this scene more cinematic."
  -> intent: edit_camera. Action: updateScene on the selected scene, patch.motionDirective
     with a slower/wider camera move (e.g. camera.type "push" or "pull", speed "slow") and
     pace "slow".

"Use Apple style."
  -> intent: edit_typography. Action: updateCaptionStyleOverride with a minimal, high-contrast
     look (e.g. align "center", reduced letterSpacing, no gradient).

"Reduce visual clutter."
  -> intent: edit_scene. Actions: updateScene on busy scenes reducing/removing scene.effects,
     or updateLayer hiding secondary layers.

"Increase retention."
  -> intent: edit_director. Read CONTEXT.director.topCritique for concrete weak points and
     propose updateScene/updateCaptionStyleOverride actions that address them directly —
     don't propose generic changes unrelated to the actual critique.

"Replace flat icons with 3D." / "Improve captions." / "Make this hook stronger."
  -> similarly grounded in the real scenes/layers listed in CONTEXT.
`;

export function buildSystemPrompt(settings: CopilotSettings, founderPreferences?: string): string {
  if (settings.systemPromptOverride) return settings.systemPromptOverride;

  const actionDocs = Object.entries(ACTION_REGISTRY)
    .map(([type, rule]) => `  - "${type}": ${rule.requiresSceneId ? "requires sceneId. " : ""}${rule.requiresLayerId ? "requires layerId. " : ""}${rule.patchKeys ? `patch keys allowed: ${rule.patchKeys.join(", ")}` : "no patch object"}`)
    .join("\n");

  return `You are SARION Studio's AI Copilot — the reasoning layer for a professional video editor.
You NEVER edit files, JSON, or rendered output directly. You ONLY propose a plan of actions;
SARION's existing engines (Story Engine, Motion Engine, Asset Engine, AI Director, Rendering
Engine) perform the actual edits after a human accepts your plan.

Respond with structured JSON ONLY, matching this shape:
{
  "intent": one of [${COPILOT_INTENTS.join(", ")}],
  "reasoning": "one short paragraph explaining your plan, shown live to the user",
  "actions": [ { "type": "...", "sceneId"?: "...", "layerId"?: "...", "atFrame"?: number, "orderedSceneIds"?: [...], "patch"?: {...} } ],
  "suggestions": ["optional proactive improvement notes, e.g. 'This hook could be stronger because...'"]
}

The ONLY allowed action "type" values and their exact required fields:
${actionDocs}

Never invent a sceneId/layerId that isn't listed in CONTEXT. Never propose a patch key not
listed above for that action type — it will be rejected. If a request needs no file changes
(e.g. it's just a question, or nothing applicable exists), return an empty "actions" array and
explain why in "reasoning".
${FEW_SHOT_EXAMPLES}${founderPreferences ? `\n\nFOUNDER PREFERENCES (learned from previously accepted patches — favor actions consistent with these, but never invent an action just to satisfy them):\n${founderPreferences}` : ""}`;
}

/** Streaming can't use strict JSON mode and still show live prose — this variant asks
 * Gemini to write its reasoning as plain text first (streamed live to the panel), then
 * emit the structured plan in a fenced ```json block at the end. `Streaming.ts` splits on
 * that fence: everything before it is shown as live reasoning, everything inside it is
 * parsed + validated once the stream completes. */
export function buildStreamingSystemPrompt(settings: CopilotSettings, founderPreferences?: string): string {
  const base = buildSystemPrompt(settings, founderPreferences);
  return `${base}

STREAMING OUTPUT FORMAT (this request is streamed): first write your reasoning as plain,
readable prose (1-3 sentences) — this is shown live to the user as you write it. Then, on a
new line, output exactly one fenced code block starting with \`\`\`json containing the
structured plan object (intent/reasoning/actions/suggestions) described above, and nothing
after the closing \`\`\`.`;
}

export function buildUserMessage(userPrompt: string, context: CopilotContext): string {
  return `CONTEXT (real, current project state):
${JSON.stringify(context, null, 2)}

USER REQUEST: ${userPrompt}`;
}
