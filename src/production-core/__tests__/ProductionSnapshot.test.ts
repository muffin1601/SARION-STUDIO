import { describe, it, expect } from "vitest";
import { buildProductionSnapshot } from "../ProductionSnapshot";
import type { ProductionBlueprint, ProductionShot } from "../../director-ai/types";

function makeShot(id: string, shotType: string): ProductionShot {
  return {
    id, beatId: "b1", order: 0, shotType: shotType as never, lensMm: 35, movement: "static", durationSeconds: 3,
    emotion: "confidence", composition: "c", characterNames: [], environmentName: null, propNames: [],
    startFrame: 0, durationFrames: 90, lighting: "documentary" as never,
    prompt: { shotId: id, subject: "s", environment: "e", props: [], lighting: "documentary", lens: "35mm", composition: "c", movement: "static", emotion: "confidence", style: "sarion", cameraPath: "static", colorPalette: [], durationSeconds: 3, aspectRatio: "9:16", frameRate: 30, resolution: "1080p", negativePrompts: [] },
    decision: { action: "generate", contentKey: "k", reason: "r" },
  };
}

const blueprint: ProductionBlueprint = {
  generatedAt: "x",
  direction: {} as never,
  colorScript: { entries: [] },
  shotsByBeat: { b1: [makeShot("s1", "wide")] },
  continuityFindings: [],
  report: {} as never,
};

describe("buildProductionSnapshot", () => {
  it("captures shot plan and prompt content deterministically", () => {
    const snapshot = buildProductionSnapshot(blueprint, [], null);
    expect(snapshot.shotPlan).toEqual([{ beatId: "b1", shotIds: ["s1"], shotTypes: ["wide"] }]);
    expect(snapshot.prompts).toEqual([{ shotId: "s1", subject: "s", lighting: "documentary", lens: "35mm" }]);
  });

  it("excludes real timestamps from the timeline so two runs at different times still compare equal", () => {
    const a = buildProductionSnapshot(blueprint, [{ timestamp: "2026-01-01T00:00:00.000Z", stage: "plan", status: "completed" }], null);
    const b = buildProductionSnapshot(blueprint, [{ timestamp: "2030-06-01T00:00:00.000Z", stage: "plan", status: "completed" }], null);
    expect(JSON.stringify(a.timeline)).toBe(JSON.stringify(b.timeline));
  });
});
