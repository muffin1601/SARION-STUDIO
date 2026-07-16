import { describe, it, expect } from "vitest";
import { planActions } from "../ActionPlanner";
import { validateCopilotResponse } from "../ResponseValidator";
import type { CopilotContext } from "../types";

const CONTEXT: CopilotContext = {
  project: { id: "p1", name: "Test", format: "short", aspectRatio: "9:16", fps: 30, themeId: "sarion", motionPackId: "premium-motion", captionStyleId: "sarion" },
  selection: { sceneId: "beat-2", layerId: null },
  scenes: [
    { id: "beat-1", role: "hook", headline: "Hook", durationFrames: 60, startFrame: 0, hasMotionDirective: false, layerCount: 1, visible: true, locked: false },
    { id: "beat-2", role: "cta", headline: "CTA", durationFrames: 60, startFrame: 60, hasMotionDirective: false, layerCount: 0, visible: true, locked: false },
  ],
  story: null,
  director: null,
  assetCategories: [],
  theme: null,
  conversation: [],
};

describe("planActions", () => {
  it("resolves a missing sceneId to the currently selected scene", () => {
    // Gemini omitted sceneId entirely (meant "the selected scene") — ResponseValidator
    // allows this (defaults to ""), ActionPlanner is what actually resolves it.
    const validated = validateCopilotResponse({
      intent: "edit_scene",
      reasoning: "Updating the selected scene.",
      actions: [{ type: "updateScene", patch: { headline: "Stronger CTA" } }],
      suggestions: [],
    });
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const result = planActions(validated.data, CONTEXT);
    expect(result.actions[0]).toMatchObject({ type: "updateScene", sceneId: "beat-2" });
  });

  it("drops an action referencing a scene id that doesn't exist, with a warning", () => {
    const plan = {
      intent: "edit_scene" as const,
      reasoning: "test",
      actions: [{ type: "updateScene" as const, sceneId: "beat-999", patch: { headline: "x" } }],
      suggestions: [],
    };
    const result = planActions(plan, CONTEXT);
    expect(result.actions).toHaveLength(0);
    expect(result.warnings[0]).toMatch(/beat-999/);
  });

  it("orders deleteScene actions after every other action in the same plan", () => {
    const plan = {
      intent: "edit_timeline" as const,
      reasoning: "Cleaning up.",
      actions: [
        { type: "deleteScene" as const, sceneId: "beat-1" },
        { type: "updateScene" as const, sceneId: "beat-2", patch: { headline: "Updated" } },
      ],
      suggestions: [],
    };
    const result = planActions(plan, CONTEXT);
    expect(result.actions.map((a) => a.type)).toEqual(["updateScene", "deleteScene"]);
  });

  it("rejects a reorderScenes action containing an unknown scene id", () => {
    const plan = {
      intent: "edit_timeline" as const,
      reasoning: "test",
      actions: [{ type: "reorderScenes" as const, orderedSceneIds: ["beat-2", "beat-999"] }],
      suggestions: [],
    };
    const result = planActions(plan, CONTEXT);
    expect(result.actions).toHaveLength(0);
    expect(result.warnings.length).toBeGreaterThan(0);
  });
});
