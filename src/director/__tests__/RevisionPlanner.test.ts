import { describe, it, expect } from "vitest";
import { applyRevisions, planRevisions } from "../RevisionPlanner";
import { getDirectorMode } from "../CreativeDirector";
import { beat } from "./fixtures";
import type { BeatDirection, CritiqueFinding } from "../types";

function direction(beatId: string, overrides: Partial<BeatDirection> = {}): BeatDirection {
  return {
    beatId,
    camera: { primaryMove: "static", speed: "medium", allowShake: false, focusDiscipline: "always-sharp" },
    typography: { weight: "bold", caseStyle: "upper", emphasisStyle: "glow", maxWordsOnScreen: 3 },
    editing: { transitionId: "flashWhite", cutDurationFrames: 60, sceneDensity: "balanced" },
    attentionScore: 90,
    predictedDrop: false,
    interruptSuggested: false,
    audioEmphasis: "normal",
    brandViolations: [],
    ...overrides,
  };
}

describe("RevisionPlanner — planRevisions", () => {
  const mode = getDirectorMode("sarion");

  it("proposes a camera change for a static_section finding", () => {
    const b = beat({ id: "b1" });
    const finding: CritiqueFinding = { category: "static_section", beatId: "b1", severity: "high", message: "x", recommendation: "y" };
    const actions = planRevisions([finding], [b], [direction("b1")], mode);
    expect(actions.some((a) => a.field === "camera" && a.beatId === "b1")).toBe(true);
  });

  it("proposes a typography relaxation for too_much_text when the headline genuinely needs more room", () => {
    const b = beat({ id: "b1", headline: "THIS HEADLINE HAS SIX WORDS" });
    const finding: CritiqueFinding = { category: "too_much_text", beatId: "b1", severity: "medium", message: "x", recommendation: "y" };
    const actions = planRevisions([finding], [b], [direction("b1")], mode);
    const action = actions.find((a) => a.field === "typography");
    expect(action).toBeDefined();
    expect(Number(action!.to)).toBeGreaterThan(Number(action!.from));
  });

  it("proposes swapping to an alternate asset for asset_repetition when one is available", () => {
    const b = beat({ id: "b1", suggestedAssetNames: ["ChatGPT", "Claude"] });
    const finding: CritiqueFinding = { category: "asset_repetition", beatId: "b1", severity: "low", message: "x", recommendation: "y" };
    const actions = planRevisions([finding], [b], [direction("b1")], mode);
    expect(actions.some((a) => a.field === "asset" && a.to === "Claude")).toBe(true);
  });

  it("does not propose an asset swap when there's only one suggested asset", () => {
    const b = beat({ id: "b1", suggestedAssetNames: ["ChatGPT"] });
    const finding: CritiqueFinding = { category: "asset_repetition", beatId: "b1", severity: "low", message: "x", recommendation: "y" };
    const actions = planRevisions([finding], [b], [direction("b1")], mode);
    expect(actions.some((a) => a.field === "asset")).toBe(false);
  });

  it("does NOT propose an automatic fix for weak_pacing (out of Director's authority)", () => {
    const b = beat({ id: "b1" });
    const finding: CritiqueFinding = { category: "weak_pacing", severity: "medium", message: "x", recommendation: "y" };
    const actions = planRevisions([finding], [b], [direction("b1")], mode);
    expect(actions).toHaveLength(0);
  });

  it("ignores findings with no matching beat", () => {
    const finding: CritiqueFinding = { category: "static_section", beatId: "does-not-exist", severity: "high", message: "x", recommendation: "y" };
    expect(() => planRevisions([finding], [beat({ id: "b1" })], [direction("b1")], mode)).not.toThrow();
  });
});

describe("RevisionPlanner — applyRevisions", () => {
  it("applies a camera action to the correct beat only", () => {
    const directions = [direction("b1"), direction("b2")];
    const revised = applyRevisions(directions, [{ beatId: "b1", field: "camera", from: "static", to: "push", reason: "x" }], "SARION");
    expect(revised.find((d) => d.beatId === "b1")!.camera.primaryMove).toBe("push");
    expect(revised.find((d) => d.beatId === "b2")!.camera.primaryMove).toBe("static");
  });

  it("resolves the __brand_logo__ placeholder to the actual brand logo name", () => {
    const directions = [direction("b1")];
    const revised = applyRevisions(directions, [{ beatId: "b1", field: "asset", from: "", to: "__brand_logo__", reason: "x" }], "SARION");
    expect(revised[0].primaryAssetOverride).toBe("SARION");
  });

  it("never mutates the original directions array", () => {
    const directions = [direction("b1")];
    const originalMove = directions[0].camera.primaryMove;
    applyRevisions(directions, [{ beatId: "b1", field: "camera", from: "static", to: "push", reason: "x" }], "SARION");
    expect(directions[0].camera.primaryMove).toBe(originalMove);
  });

  it("applies a typography action by parsing the numeric cap", () => {
    const directions = [direction("b1")];
    const revised = applyRevisions(directions, [{ beatId: "b1", field: "typography", from: "3", to: "6", reason: "x" }], "SARION");
    expect(revised[0].typography.maxWordsOnScreen).toBe(6);
  });
});
