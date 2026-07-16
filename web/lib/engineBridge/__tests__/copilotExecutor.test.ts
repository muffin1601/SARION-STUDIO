import fs from "fs";
import path from "path";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { projectDir } from "../paths";
import { readProjectConfig } from "../buildConfig";
import { applyCopilotPlan } from "../copilotExecutor";
import { validateCopilotResponse } from "@engine/copilot/ResponseValidator";
import { planActions } from "@engine/copilot/ActionPlanner";
import { buildCopilotContext } from "@engine/copilot/ContextBuilder";
import { evaluateFrame, planBeat } from "@engine/motion-engine/MotionEngine";
import type { ProjectConfig } from "@engine/types";

/**
 * The full requested proof: "User Prompt -> Gemini -> Planner -> Existing Engines -> Preview
 * -> Render" as a data-flow test. No real Gemini call is made — `RAW_GEMINI_RESPONSE` below
 * stands in for what Gemini would return for the prompt "make this scene more cinematic and
 * reduce clutter" (mocked, per the mission's testing requirement); everything downstream of
 * that — validation, planning, execution, disk persistence, and MotionEngine consuming the
 * result — is real.
 */
const PROJECT_ID = "test-copilot-fixture";

const BASE_CONFIG: ProjectConfig = {
  meta: { id: PROJECT_ID, name: "Copilot Fixture", format: "short", aspectRatio: "9:16", fps: 30, resolution: "1080p", themeId: "sarion", motionPackId: "premium-motion", captionStyleId: "sarion" },
  scenes: [
    {
      id: "beat-1",
      role: "hook",
      startFrame: 0,
      durationFrames: 90,
      voStart: 0,
      voEnd: 3,
      headline: "Original headline",
      transcriptText: "transcript",
      transitionInPresetId: "fadeIn",
      layers: [{ id: "layer-1", type: "text", props: { text: "hi" } }],
      effects: [{ type: "noise", intensity: 0.4 }, { type: "vignette", intensity: 0.5 }],
    },
  ],
  audio: { voiceoverFile: "voiceover.mp3", sfxCues: [] },
};

// Stands in for a mocked Gemini response — the exact shape the real SDK call would return
// after `responseMimeType: "application/json"`, for the prompt "make this scene more
// cinematic and reduce clutter".
const RAW_GEMINI_RESPONSE = {
  intent: "edit_camera",
  reasoning: "Slowing the camera to a wide pull reads as more cinematic, and removing the noise/vignette stack (redundant with the new depth-of-field look) reduces clutter.",
  actions: [
    {
      type: "updateScene",
      sceneId: "beat-1",
      patch: {
        motionDirective: { camera: { type: "pull", speed: "slow" }, motion: { animationPresetId: "fadeIn", intensity: "subtle" }, pace: "slow", durationFrames: 90 },
        effects: [],
      },
    },
  ],
  suggestions: ["Beat-1's transcript is short for a 3-second hook — consider extending the voiceover."],
};

beforeAll(() => {
  fs.mkdirSync(projectDir(PROJECT_ID), { recursive: true });
  fs.writeFileSync(path.join(projectDir(PROJECT_ID), "wizard-answers.json"), JSON.stringify({ projectId: PROJECT_ID }, null, 2));
  fs.writeFileSync(path.join(projectDir(PROJECT_ID), "project.config.json"), JSON.stringify(BASE_CONFIG, null, 2));
});

afterAll(() => {
  fs.rmSync(projectDir(PROJECT_ID), { recursive: true, force: true });
});

describe("Copilot chain: mocked Gemini response -> Validator -> Planner -> Executor -> disk -> MotionEngine", () => {
  it("validates the mocked Gemini response into a safe plan", () => {
    const validated = validateCopilotResponse(RAW_GEMINI_RESPONSE);
    expect(validated.ok).toBe(true);
  });

  it("plans, executes, and persists the change through the real engineBridge functions", () => {
    const before = readProjectConfig(PROJECT_ID)!;
    const beforeFrame = evaluateFrame(
      planBeat({ camera: { type: "push", speed: "medium" }, motion: { animationPresetId: "fadeIn", intensity: "standard" }, pace: "medium", durationFrames: 90 }, 1),
      10,
      30,
      before.scenes[0].effects
    );

    const validated = validateCopilotResponse(RAW_GEMINI_RESPONSE);
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const context = buildCopilotContext({
      config: before,
      selectedSceneId: "beat-1",
      selectedLayerId: null,
      story: null,
      direction: null,
      assetCategories: [],
      themeColors: null,
      conversation: [],
    });
    const planned = planActions(validated.data, context);
    expect(planned.actions).toHaveLength(1);
    expect(planned.warnings).toHaveLength(0);

    const { config, executed } = applyCopilotPlan(PROJECT_ID, planned.actions);
    expect(executed.every((e) => e.ok)).toBe(true);
    expect(config.scenes[0].motionDirective?.camera.type).toBe("pull");
    expect(config.scenes[0].effects).toEqual([]);

    // Confirm it actually landed on disk (not just in the in-memory return value).
    const onDisk = readProjectConfig(PROJECT_ID)!;
    expect(onDisk.scenes[0].motionDirective?.camera.type).toBe("pull");

    // Confirm the renderer would actually see a different frame — the "Preview -> Render"
    // half of the proof: same frame/fps, materially different MotionFrame.
    const plan = planBeat(onDisk.scenes[0].motionDirective!, 1);
    const afterFrame = evaluateFrame(plan, 10, 30, onDisk.scenes[0].effects);
    expect(afterFrame.cameraTransform).not.toBe(beforeFrame.cameraTransform);
    expect(afterFrame.layerFilter).not.toBe(beforeFrame.layerFilter);
  });

  it("rejects a plan containing a disallowed action before anything touches disk", () => {
    const malicious = { ...RAW_GEMINI_RESPONSE, actions: [{ type: "writeArbitraryFile", path: "/etc/passwd", content: "pwned" }] };
    const validated = validateCopilotResponse(malicious);
    expect(validated.ok).toBe(false);

    const onDisk = readProjectConfig(PROJECT_ID)!;
    expect(onDisk.scenes[0].headline).toBe("Original headline");
  });
});
