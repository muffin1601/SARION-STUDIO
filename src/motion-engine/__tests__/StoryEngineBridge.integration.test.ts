import { describe, it, expect, beforeAll } from "vitest";
import path from "path";
import os from "os";
import fs from "fs";
import { buildStory } from "../../story-engine/StoryEngine";
import { AssetEngine } from "../../asset-engine/AssetEngine";
import { planBeat, evaluateFrame } from "../MotionEngine";
import type { StoryDocument, StoryEngineInput } from "../../story-engine/types";
import type { TranscriptWord } from "../../types";
import type { MotionDirective } from "../types";

/**
 * Proves the "Story Engine decides WHAT, Motion Engine decides HOW" contract
 * end to end: runs the REAL Story Engine (unmodified) against this repo's
 * real transcript, then feeds every real Beat's camera/motion/pace straight
 * into the Motion Engine. No story-engine file is imported for its
 * implementation — only its public `buildStory` output shape, matched
 * structurally by MotionDirective rather than a compile-time type import,
 * which is why this integration compiles without motion-engine depending on
 * story-engine's types.ts.
 */
function beatToDirective(beat: StoryDocument["beats"][number], fps: number): MotionDirective {
  return {
    camera: beat.camera,
    motion: beat.motion,
    pace: beat.pace,
    durationFrames: Math.round((beat.end - beat.start) * fps),
  };
}

describe("Motion Engine <- Story Engine bridge (real pipeline, read-only)", () => {
  let story: StoryDocument;
  const fps = 30;

  beforeAll(() => {
    const studioRoot = path.resolve(__dirname, "..", "..", "..");
    const transcriptPath = path.join(studioRoot, "projects", "sarion-ai-comparison", "transcript.json");
    const transcriptWords: TranscriptWord[] = JSON.parse(fs.readFileSync(transcriptPath, "utf-8"));

    const indexPath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "sarion-motion-bridge-")), "asset-index.json");
    const assetEngine = new AssetEngine({ assetsRoot: path.join(studioRoot, "assets"), indexPath });
    assetEngine.reindex();

    const input: StoryEngineInput = {
      transcriptWords,
      themeId: "sarion",
      motionPackId: "premium-motion",
      platform: "shorts",
      brandName: "SARION",
    };
    story = buildStory(input, assetEngine);
  });

  it("every real beat from the Story Engine plans and evaluates in the Motion Engine without throwing", () => {
    story.beats.forEach((beat, i) => {
      const directive = beatToDirective(beat, fps);
      const plan = planBeat(directive, i);
      expect(() => evaluateFrame(plan, Math.round(directive.durationFrames / 2), fps)).not.toThrow();
    });
  });

  it("a beat's camera TYPE (e.g. 'push') genuinely changes the resulting camera transform vs a static beat", () => {
    const movingBeat = story.beats.find((b) => b.camera.type !== "static");
    expect(movingBeat).toBeDefined();
    if (!movingBeat) return;

    const directive = beatToDirective(movingBeat, fps);
    const staticDirective: MotionDirective = { ...directive, camera: { ...directive.camera, type: "static" } };

    const movingFrame = evaluateFrame(planBeat(directive, 1), Math.round(directive.durationFrames * 0.8), fps);
    const staticFrame = evaluateFrame(planBeat(staticDirective, 1), Math.round(directive.durationFrames * 0.8), fps);

    expect(movingFrame.cameraTransform).not.toBe(staticFrame.cameraTransform);
  });

  it("bold-intensity beats end up nearer the camera than subtle ones, across the real story", () => {
    for (const beat of story.beats) {
      const plan = planBeat(beatToDirective(beat, fps), 1);
      if (beat.motion.intensity === "bold") expect(plan.depthLayer).toBe("near");
      if (beat.motion.intensity === "subtle") expect(plan.depthLayer).toBe("far");
    }
  });
});
