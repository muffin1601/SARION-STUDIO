import { describe, it, expect, beforeAll } from "vitest";
import path from "path";
import os from "os";
import fs from "fs";
import { planScene } from "../ScenePlanner";
import { AssetEngine } from "../../asset-engine/AssetEngine";
import type { RawBeat } from "../BeatDetector";
import type { SentenceAnalysis } from "../types";

function sentence(overrides: Partial<SentenceAnalysis>): SentenceAnalysis {
  return {
    index: 0,
    text: "ChatGPT costs $20 a month.",
    start: 0,
    end: 2,
    words: [],
    hook: { type: "statistic", confidence: 0.7 },
    emotions: [{ emotion: "urgency", intensity: 0.8 }],
    dominantEmotion: "urgency",
    topics: ["ChatGPT", "$20"],
    informationDensity: 0.4,
    narrativePurpose: "hook",
    ...overrides,
  };
}

describe("ScenePlanner", () => {
  let assetEngine: AssetEngine;

  beforeAll(() => {
    const studioRoot = path.resolve(__dirname, "..", "..", "..");
    const indexPath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "sarion-scene-planner-")), "asset-index.json");
    assetEngine = new AssetEngine({ assetsRoot: path.join(studioRoot, "assets"), indexPath });
    assetEngine.reindex();
  });

  const rawBeat: RawBeat = {
    id: "beat-1",
    purpose: "hook",
    sentenceIndexes: [0],
    start: 0,
    end: 2,
    dominantEmotion: "urgency",
    intensity: 0.8,
    hook: { type: "statistic", confidence: 0.7 },
    headline: "CHATGPT COSTS $20",
  };

  it("suggests real assets for a beat mentioning ChatGPT and money", () => {
    const beat = planScene(rawBeat, [sentence({})], undefined, assetEngine, "sarion", "shorts");
    const names = beat.suggestedAssets.map((a) => a.assetName);
    expect(names).toContain("ChatGPT");
  });

  it("caps motion intensity to the theme's declared ceiling (apple = subtle)", () => {
    const beat = planScene(rawBeat, [sentence({})], undefined, assetEngine, "apple", "shorts");
    expect(beat.motion.intensity).toBe("subtle");
  });

  it("does not cap intensity for a theme with a bold ceiling (cyberpunk)", () => {
    const highEnergyBeat: RawBeat = { ...rawBeat, dominantEmotion: "excitement", intensity: 0.9 };
    const beat = planScene(
      highEnergyBeat,
      [sentence({ dominantEmotion: "excitement", emotions: [{ emotion: "excitement", intensity: 0.9 }], informationDensity: 0.1 })],
      undefined,
      assetEngine,
      "cyberpunk",
      "shorts"
    );
    expect(["standard", "bold"]).toContain(beat.motion.intensity);
  });

  it("produces a longer scene for the long-form platform than for shorts", () => {
    const shortsBeat = planScene(rawBeat, [sentence({})], undefined, assetEngine, "sarion", "shorts");
    const longBeat = planScene(rawBeat, [sentence({ informationDensity: 0.7 })], undefined, assetEngine, "sarion", "long");
    // long-form's dense-info -> slow pace scene-length multiplier (1.25) should not produce a shorter clip than shorts' fast one
    expect(longBeat.end - longBeat.start).toBeGreaterThanOrEqual(shortsBeat.end - shortsBeat.start);
  });

  it("never crashes on a beat with zero matching sentences", () => {
    expect(() => planScene(rawBeat, [], undefined, assetEngine, "sarion", "shorts")).not.toThrow();
  });
});
