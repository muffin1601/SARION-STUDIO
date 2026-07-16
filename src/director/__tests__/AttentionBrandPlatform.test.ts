import { describe, it, expect } from "vitest";
import { computeAttentionCurve, evaluateBeatAttention } from "../AttentionDirector";
import { checkBeatBrandCompliance, checkLogoUsage, checkMotionLanguageConsistency, checkThemeColorConsistency } from "../BrandDirector";
import { applyPlatformConstraints, getPlatformProfile } from "../PlatformDirector";
import { beat, makeBeats, TEST_BRAND } from "./fixtures";

describe("AttentionDirector", () => {
  it("produces one curve point per second across the video's duration", () => {
    const beats = makeBeats(3);
    const curve = computeAttentionCurve(beats);
    expect(curve.length).toBeGreaterThan(0);
    expect(curve[curve.length - 1].second).toBeCloseTo(beats[beats.length - 1].end, 0);
  });

  it("attention never goes below 0 or above 100", () => {
    const curve = computeAttentionCurve(makeBeats(5, () => ({ pace: "slow", intensity: 0 })));
    for (const point of curve) {
      expect(point.attention).toBeGreaterThanOrEqual(0);
      expect(point.attention).toBeLessThanOrEqual(100);
    }
  });

  it("a hook beat gets a bigger attention bump than an ordinary beat", () => {
    const hookBeats = makeBeats(2, (i) => (i === 0 ? { purpose: "hook", start: 0, end: 5 } : { start: 5, end: 10 }));
    const curve = computeAttentionCurve(hookBeats);
    expect(curve[0].attention).toBeGreaterThan(80);
  });

  it("a long, slow, low-interrupt beat predicts a retention drop", () => {
    const longSlowBeat = beat({ id: "b1", start: 0, end: 15, pace: "slow", intensity: 0.1, patternInterruptCount: 0 });
    const curve = computeAttentionCurve([longSlowBeat]);
    const result = evaluateBeatAttention(longSlowBeat, curve);
    expect(result.predictedDrop).toBe(true);
    expect(result.interruptSuggested).toBe(true);
  });

  it("does not suggest an interrupt for a beat that already has pattern interrupts planned", () => {
    const covered = beat({ id: "b1", start: 0, end: 15, pace: "slow", intensity: 0.1, patternInterruptCount: 4 });
    const curve = computeAttentionCurve([covered]);
    const result = evaluateBeatAttention(covered, curve);
    expect(result.interruptSuggested).toBe(false);
  });
});

describe("BrandDirector", () => {
  it("flags a theme whose colors don't match the brand at all", () => {
    const violations = checkThemeColorConsistency("apple", TEST_BRAND); // apple theme is black/white, not SARION's blue
    expect(violations.length).toBeGreaterThan(0);
  });

  it("passes for a theme that matches the brand's own colors", () => {
    const violations = checkThemeColorConsistency("sarion", TEST_BRAND);
    expect(violations).toHaveLength(0);
  });

  it("flags a motion feel not in the brand's allowed list", () => {
    const restrictiveBrand = { ...TEST_BRAND, allowedMotionFeels: ["minimal" as const] };
    const violations = checkMotionLanguageConsistency("sarion", restrictiveBrand);
    expect(violations.length).toBeGreaterThan(0);
  });

  it("flags a CTA beat that doesn't feature the brand logo", () => {
    const ctaBeat = beat({ purpose: "cta", suggestedAssetNames: ["SomeOtherLogo"] });
    expect(checkLogoUsage(ctaBeat, TEST_BRAND).length).toBeGreaterThan(0);
  });

  it("does not flag non-CTA beats for missing the logo", () => {
    const nonCta = beat({ purpose: "demo", suggestedAssetNames: ["ChatGPT"] });
    expect(checkLogoUsage(nonCta, TEST_BRAND)).toHaveLength(0);
  });

  it("checkBeatBrandCompliance passes a clean CTA beat with the logo present", () => {
    const cleanCta = beat({ purpose: "cta", suggestedAssetNames: ["SARION"] });
    expect(checkBeatBrandCompliance(cleanCta, "sarion", TEST_BRAND)).toHaveLength(0);
  });
});

describe("PlatformDirector", () => {
  it("long-form allows a longer max cut duration than shorts", () => {
    expect(getPlatformProfile("long").maxSceneSeconds).toBeGreaterThan(getPlatformProfile("shorts").maxSceneSeconds);
  });

  it("shorts caps caption density to dense regardless of the mode's own typography choice", () => {
    const result = applyPlatformConstraints(
      "shorts",
      30,
      { primaryMove: "push", speed: "medium", allowShake: true, focusDiscipline: "always-sharp" },
      { weight: "bold", caseStyle: "upper", emphasisStyle: "glow", maxWordsOnScreen: 8 },
      { transitionId: "maskReveal", cutDurationFrames: 500, sceneDensity: "sparse" }
    );
    expect(result.typography.maxWordsOnScreen).toBeLessThanOrEqual(4);
    expect(result.editing.sceneDensity).toBe("dense");
  });

  it("never lets cut duration exceed the platform's max scene duration in frames", () => {
    const result = applyPlatformConstraints(
      "shorts",
      30,
      { primaryMove: "push", speed: "medium", allowShake: true, focusDiscipline: "always-sharp" },
      { weight: "bold", caseStyle: "upper", emphasisStyle: "glow", maxWordsOnScreen: 4 },
      { transitionId: "maskReveal", cutDurationFrames: 1000, sceneDensity: "balanced" }
    );
    expect(result.editing.cutDurationFrames).toBeLessThanOrEqual(getPlatformProfile("shorts").maxSceneSeconds * 30);
  });
});
