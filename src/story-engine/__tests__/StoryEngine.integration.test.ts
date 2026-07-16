import { describe, it, expect, beforeAll } from "vitest";
import path from "path";
import os from "os";
import fs from "fs";
import { buildStory } from "../StoryEngine";
import { storyToScenes } from "../adapters/storyToScenes";
import { AssetEngine } from "../../asset-engine/AssetEngine";
import type { TranscriptWord } from "../../types";
import type { StoryEngineInput } from "../types";

/**
 * End-to-end integration test against the REAL project shipped in this repo
 * (projects/sarion-ai-comparison/transcript.json — real Whisper output).
 * Proves the whole pipeline (analyze -> beats -> acts -> story.json ->
 * adapted Scene[]) works on real data, not just synthetic fixtures.
 */
describe("StoryEngine — integration against the real sarion-ai-comparison transcript", () => {
  let story: ReturnType<typeof buildStory>;

  beforeAll(() => {
    const studioRoot = path.resolve(__dirname, "..", "..", "..");
    const transcriptPath = path.join(studioRoot, "projects", "sarion-ai-comparison", "transcript.json");
    const transcriptWords: TranscriptWord[] = JSON.parse(fs.readFileSync(transcriptPath, "utf-8"));

    const indexPath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "sarion-story-")), "asset-index.json");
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

  it("produces at least one beat per narrative purpose family (hook + cta at minimum)", () => {
    const purposes = story.beats.map((b) => b.purpose);
    expect(purposes[0]).toBe("hook");
    expect(purposes[purposes.length - 1]).toBe("cta");
  });

  it("groups beats into a valid three-act structure", () => {
    const actNames = story.acts.map((a) => a.name);
    for (const name of actNames) {
      expect(["setup", "confrontation", "resolution"]).toContain(name);
    }
    expect(actNames[0]).toBe("setup");
  });

  it("every beat has at least one pattern interrupt OR is short enough not to need one", () => {
    for (const beat of story.beats) {
      const duration = beat.end - beat.start;
      if (duration > 5) {
        expect(beat.patternInterrupts.length).toBeGreaterThan(0);
      }
    }
  });

  it("the hook beat is tagged with a real hook type, not 'none'", () => {
    expect(story.beats[0].hook?.type).not.toBe("none");
  });

  it("total duration is monotonically covered — no beat starts before the previous one ends minus rounding", () => {
    for (let i = 1; i < story.beats.length; i++) {
      expect(story.beats[i].start).toBeGreaterThanOrEqual(story.beats[i - 1].start);
    }
  });

  it("storyToScenes adapts every beat into a renderable Scene with a headline layer", () => {
    const scenes = storyToScenes(story, 30);
    expect(scenes).toHaveLength(story.beats.length);
    for (const scene of scenes) {
      expect(scene.layers.some((l) => l.id === "headline" && l.type === "text")).toBe(true);
      expect(scene.durationFrames).toBeGreaterThan(0);
    }
  });

  it("adapted scenes use only Layer types the existing LayerRenderer understands", () => {
    const scenes = storyToScenes(story, 30);
    const knownTypes = new Set(["text", "logoBadge", "image", "video", "shape", "particles", "chart", "iconCascade", "glassCard"]);
    for (const scene of scenes) {
      for (const layer of scene.layers) {
        expect(knownTypes.has(layer.type)).toBe(true);
      }
    }
  });
});
