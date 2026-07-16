import { describe, it, expect } from "vitest";
import { critique } from "../VideoCritic";
import { scoreVideo } from "../VideoScorer";
import { evaluateQualityGate, QUALITY_THRESHOLDS } from "../QualityGate";
import { beat, makeBeats } from "./fixtures";
import type { BeatDirection, ThumbnailConcept } from "../types";

function direction(beatId: string, overrides: Partial<BeatDirection> = {}): BeatDirection {
  return {
    beatId,
    camera: { primaryMove: "push", speed: "medium", allowShake: false, focusDiscipline: "always-sharp" },
    typography: { weight: "bold", caseStyle: "upper", emphasisStyle: "glow", maxWordsOnScreen: 6 },
    editing: { transitionId: "maskReveal", cutDurationFrames: 60, sceneDensity: "balanced" },
    attentionScore: 90,
    predictedDrop: false,
    interruptSuggested: false,
    audioEmphasis: "normal",
    brandViolations: [],
    ...overrides,
  };
}

const CLEAN_THUMBNAIL: ThumbnailConcept = {
  composition: "ruleOfThirds",
  focalPoint: "ChatGPT",
  text: "STOP WASTING $20",
  emotion: "fear",
  contrastStrategy: "bright glowing subject against dark background",
  negativeSpacePercent: 30,
  safeCropNote: "safe",
};

describe("VideoCritic", () => {
  it("flags a long static beat with no pattern interrupts", () => {
    const beats = makeBeats(2, (i) => (i === 0 ? { start: 0, end: 8, patternInterruptCount: 0 } : {}));
    const directions = beats.map((b) => direction(b.id, { camera: { ...direction(b.id).camera, primaryMove: "static" } }));
    const findings = critique(beats, directions, [1, 1]);
    expect(findings.some((f) => f.category === "static_section")).toBe(true);
  });

  it("flags a hook beat with no recognized hook archetype", () => {
    const beats = makeBeats(2, (i) => (i === 0 ? { hookType: undefined } : {}));
    const directions = beats.map((b) => direction(b.id));
    const findings = critique(beats, directions, [1, 1]);
    expect(findings.some((f) => f.category === "weak_hook")).toBe(true);
  });

  it("does not flag a hook beat that DOES have a recognized hook type", () => {
    const beats = makeBeats(2, (i) => (i === 0 ? { hookType: "statistic" } : {}));
    const directions = beats.map((b) => direction(b.id));
    const findings = critique(beats, directions, [1, 1]);
    expect(findings.some((f) => f.category === "weak_hook")).toBe(false);
  });

  it("flags a missing CTA beat entirely", () => {
    const beats = makeBeats(2, () => ({ purpose: "problem" })); // no hook, no cta anywhere
    const directions = beats.map((b) => direction(b.id));
    const findings = critique(beats, directions, [1, 1]);
    expect(findings.some((f) => f.category === "weak_cta")).toBe(true);
  });

  it("flags too much text when the headline exceeds the directed word cap", () => {
    const beats = [beat({ headline: "THIS HEADLINE HAS FAR TOO MANY WORDS ON IT" })];
    const directions = [direction(beats[0].id, { typography: { ...direction(beats[0].id).typography, maxWordsOnScreen: 3 } })];
    const findings = critique(beats, directions, [1]);
    expect(findings.some((f) => f.category === "too_much_text")).toBe(true);
  });

  it("flags repeated camera moves across 3+ consecutive beats", () => {
    const beats = makeBeats(4, (i) => ({ purpose: i === 0 ? "problem" : "problem" }));
    const directions = beats.map((b) => direction(b.id, { camera: { ...direction(b.id).camera, primaryMove: "push" } }));
    const findings = critique(beats, directions, [1, 1, 1, 1]);
    expect(findings.some((f) => f.category === "camera_repetition")).toBe(true);
  });

  it("a clean, well-directed video produces no high-severity findings", () => {
    const beats = makeBeats(4, (i) => ({
      headline: "SHORT",
      hookType: i === 0 ? "statistic" : undefined,
      patternInterruptCount: 2,
      suggestedAssetNames: [`asset-${i}`],
    }));
    const cameraMoves = ["push", "pan", "tracking", "push"];
    const directions = beats.map((b, i) =>
      direction(b.id, {
        camera: { ...direction(b.id).camera, primaryMove: cameraMoves[i] },
        brandViolations: [],
      })
    );
    const findings = critique(beats, directions, [1, 0.9, 1.1, 0.95]);
    expect(findings.filter((f) => f.severity === "high")).toHaveLength(0);
  });
});

describe("VideoScorer", () => {
  it("a video with zero findings and a full attention curve scores near 100 on every dimension", () => {
    const curve = Array.from({ length: 10 }, (_, s) => ({ second: s, attention: 95 }));
    const scores = scoreVideo([], curve, 0, CLEAN_THUMBNAIL);
    expect(scores.overall).toBeGreaterThan(90);
    expect(scores.hook).toBe(100);
    expect(scores.brandConsistency).toBe(100);
  });

  it("high-severity findings reduce their target dimension more than low-severity ones", () => {
    const curve = [{ second: 0, attention: 90 }];
    const withHigh = scoreVideo([{ category: "weak_hook", severity: "high", message: "x", recommendation: "y" }], curve, 0, CLEAN_THUMBNAIL);
    const withLow = scoreVideo([{ category: "asset_repetition", severity: "low", message: "x", recommendation: "y" }], curve, 0, CLEAN_THUMBNAIL);
    expect(withHigh.hook).toBeLessThan(100);
    expect(withLow.visualQuality).toBeGreaterThan(withHigh.hook);
  });

  it("brand violations reduce brandConsistency", () => {
    const curve = [{ second: 0, attention: 90 }];
    const scores = scoreVideo([], curve, 3, CLEAN_THUMBNAIL);
    expect(scores.brandConsistency).toBeLessThan(100);
  });

  it("scores never go below 0 even with many findings", () => {
    const curve = [{ second: 0, attention: 0 }];
    const manyFindings = Array.from({ length: 20 }, () => ({ category: "weak_hook" as const, severity: "high" as const, message: "x", recommendation: "y" }));
    const scores = scoreVideo(manyFindings, curve, 20, CLEAN_THUMBNAIL);
    expect(scores.hook).toBeGreaterThanOrEqual(0);
    expect(scores.brandConsistency).toBeGreaterThanOrEqual(0);
  });

  it("a missing thumbnail text/focal point reduces thumbnailQuality", () => {
    const curve = [{ second: 0, attention: 90 }];
    const badThumbnail: ThumbnailConcept = { ...CLEAN_THUMBNAIL, text: "", focalPoint: "" };
    const scores = scoreVideo([], curve, 0, badThumbnail);
    expect(scores.thumbnailQuality).toBeLessThan(100);
  });
});

describe("QualityGate", () => {
  it("passes a scorecard that meets every threshold", () => {
    const scores = { overall: 95, hook: 90, retention: 90, visualQuality: 90, motionQuality: 90, storyQuality: 90, brandConsistency: 95, thumbnailQuality: 90, ctaStrength: 90 };
    expect(evaluateQualityGate(scores).passed).toBe(true);
  });

  it("blocks and names the specific reason when hook is below threshold", () => {
    const scores = { overall: 95, hook: 50, retention: 90, visualQuality: 90, motionQuality: 90, storyQuality: 90, brandConsistency: 95, thumbnailQuality: 90, ctaStrength: 90 };
    const result = evaluateQualityGate(scores);
    expect(result.passed).toBe(false);
    expect(result.blockingReasons.some((r) => r.includes("Hook"))).toBe(true);
  });

  it("blocks on multiple simultaneous failures with one reason each", () => {
    const scores = { overall: 50, hook: 50, retention: 50, visualQuality: 50, motionQuality: 90, storyQuality: 90, brandConsistency: 50, thumbnailQuality: 90, ctaStrength: 90 };
    const result = evaluateQualityGate(scores);
    expect(result.blockingReasons.length).toBeGreaterThanOrEqual(4);
  });

  it("thresholds match the mission's stated values exactly", () => {
    expect(QUALITY_THRESHOLDS).toEqual({ hook: 80, retention: 80, brandConsistency: 90, visualQuality: 85, overall: 90 });
  });
});
