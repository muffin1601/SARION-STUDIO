import { describe, it, expect } from "vitest";
import { validateCopilotResponse } from "../ResponseValidator";

const VALID = {
  intent: "edit_camera",
  reasoning: "Slowing the camera move for a more cinematic feel.",
  actions: [{ type: "updateScene", sceneId: "beat-1", patch: { motionDirective: { camera: { type: "pull", speed: "slow" }, motion: { animationPresetId: "fadeIn", intensity: "subtle" }, pace: "slow", durationFrames: 90 } } }],
  suggestions: ["Consider slowing beat-2 too for consistency."],
};

describe("validateCopilotResponse", () => {
  it("accepts a well-formed response", () => {
    const result = validateCopilotResponse(VALID);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.intent).toBe("edit_camera");
      expect(result.data.actions).toHaveLength(1);
      expect(result.data.suggestions).toHaveLength(1);
    }
  });

  it("rejects a non-object response", () => {
    const result = validateCopilotResponse("just a string");
    expect(result.ok).toBe(false);
  });

  it("rejects an unknown intent", () => {
    const result = validateCopilotResponse({ ...VALID, intent: "delete_everything" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe("invalid_response");
  });

  it("rejects an unknown action type (not in the 8-action whitelist)", () => {
    const result = validateCopilotResponse({
      ...VALID,
      actions: [{ type: "runShellCommand", patch: { cmd: "rm -rf /" } }],
    });
    expect(result.ok).toBe(false);
  });

  it("rejects a disallowed patch key even on a known action type", () => {
    const result = validateCopilotResponse({
      ...VALID,
      actions: [{ type: "updateScene", sceneId: "beat-1", patch: { arbitraryCode: "console.log(1)" } }],
    });
    expect(result.ok).toBe(false);
  });

  it("allows updateScene to omit sceneId (defaults to '' — ActionPlanner resolves it against the selection)", () => {
    const result = validateCopilotResponse({
      ...VALID,
      actions: [{ type: "updateScene", patch: { headline: "New headline" } }],
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.actions[0]).toMatchObject({ sceneId: "" });
  });

  it("rejects updateLayer missing a required layerId (never inferred, unlike sceneId)", () => {
    const result = validateCopilotResponse({
      ...VALID,
      actions: [{ type: "updateLayer", sceneId: "beat-1", patch: { delayFrames: 5 } }],
    });
    expect(result.ok).toBe(false);
  });

  it("rejects reorderScenes without orderedSceneIds", () => {
    const result = validateCopilotResponse({ ...VALID, actions: [{ type: "reorderScenes" }] });
    expect(result.ok).toBe(false);
  });

  it("accepts an empty actions array (suggestions-only response)", () => {
    const result = validateCopilotResponse({ intent: "edit_director", reasoning: "No changes needed right now.", actions: [], suggestions: ["Your CTA could be stronger."] });
    expect(result.ok).toBe(true);
  });

  it("rejects a missing reasoning field", () => {
    const result = validateCopilotResponse({ intent: "edit_scene", actions: [] });
    expect(result.ok).toBe(false);
  });
});
