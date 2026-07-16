import { describe, it, expect } from "vitest";
import { groupIntoActs, pickSceneTemplate } from "../StoryPlanner";
import type { RawBeat } from "../BeatDetector";
import type { NarrativePurpose } from "../types";

function beat(id: string, purpose: NarrativePurpose, start: number, end: number): RawBeat {
  return { id, purpose, sentenceIndexes: [], start, end, dominantEmotion: "neutral", intensity: 0.5, headline: id.toUpperCase() };
}

describe("StoryPlanner — groupIntoActs", () => {
  it("groups hook/problem/why into setup, proof/demo/comparison into confrontation, result/cta into resolution", () => {
    const beats = [
      beat("b1", "hook", 0, 1),
      beat("b2", "problem", 1, 2),
      beat("b3", "demo", 2, 3),
      beat("b4", "comparison", 3, 4),
      beat("b5", "cta", 4, 5),
    ];
    const acts = groupIntoActs(beats);
    expect(acts.map((a) => a.name)).toEqual(["setup", "confrontation", "resolution"]);
    expect(acts[0].beatIds).toEqual(["b1", "b2"]);
    expect(acts[1].beatIds).toEqual(["b3", "b4"]);
    expect(acts[2].beatIds).toEqual(["b5"]);
  });

  it("returns an empty array for no beats", () => {
    expect(groupIntoActs([])).toEqual([]);
  });

  it("act start/end track the first/last beat's timing", () => {
    const beats = [beat("b1", "hook", 0, 2), beat("b2", "problem", 2, 5)];
    const acts = groupIntoActs(beats);
    expect(acts[0].start).toBe(0);
    expect(acts[0].end).toBe(5);
  });
});

describe("StoryPlanner — pickSceneTemplate", () => {
  it("picks 'cta' for a purpose sequence that is just a CTA", () => {
    expect(pickSceneTemplate(["cta"])).toBe("cta");
  });

  it("picks 'explainer' for a full hook->problem->why->demo->result arc", () => {
    expect(pickSceneTemplate(["hook", "problem", "why", "demo", "result"])).toBe("explainer");
  });

  it("picks 'before-after' for a problem->result arc", () => {
    expect(pickSceneTemplate(["problem", "result"])).toBe("before-after");
  });
});
