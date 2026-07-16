import { describe, it, expect } from "vitest";
import { getDirectorMode, inferDirectorMode, listDirectorModes } from "../CreativeDirector";
import { directCamera, directTypography } from "../VisualDirector";
import { directEditing } from "../EditingDirector";
import { computeRhythmCurve, isMonotonousRhythm } from "../RhythmDirector";
import { beat, makeBeats } from "./fixtures";

describe("CreativeDirector", () => {
  it("an explicit directorModeId always wins", () => {
    expect(inferDirectorMode("apple", "retention", "luxury").id).toBe("luxury");
  });

  it("theme id maps to a sensible mode when no explicit mode is given", () => {
    expect(inferDirectorMode("apple", "retention").id).toBe("apple");
    expect(inferDirectorMode("sarion", "retention").id).toBe("sarion");
  });

  it("falls back to the goal-based mode for an unrecognized theme", () => {
    expect(inferDirectorMode("some-custom-theme", "education").id).toBe("aliabdaal");
  });

  it("lists all 8 director modes from the mission", () => {
    const ids = listDirectorModes().map((m) => m.id);
    expect(ids).toEqual(
      expect.arrayContaining(["apple", "mrwhosetheboss", "futurepedia", "aliabdaal", "business", "minimal", "luxury", "sarion"])
    );
  });

  it("getDirectorMode never throws for an unknown id — falls back to sarion", () => {
    // @ts-expect-error deliberately invalid mode id to exercise the fallback
    expect(getDirectorMode("not-a-real-mode").id).toBe("sarion");
  });
});

describe("VisualDirector", () => {
  const mode = getDirectorMode("mrwhosetheboss");

  it("hook and cta beats always get the mode's signature (first) camera move", () => {
    const hook = directCamera(beat({ purpose: "hook" }), 5, mode);
    const cta = directCamera(beat({ purpose: "cta" }), 5, mode);
    expect(hook.primaryMove).toBe(mode.camera.preferredMoves[0]);
    expect(cta.primaryMove).toBe(mode.camera.preferredMoves[0]);
  });

  it("non-hook/cta beats rotate across the mode's preferred moves by index", () => {
    const a = directCamera(beat({ purpose: "problem" }), 0, mode);
    const b = directCamera(beat({ purpose: "problem" }), 1, mode);
    expect(a.primaryMove).toBe(mode.camera.preferredMoves[0]);
    expect(b.primaryMove).toBe(mode.camera.preferredMoves[1]);
    expect(a.primaryMove).not.toBe(b.primaryMove);
  });

  it("allowShake requires both the mode's permission AND bold motion intensity", () => {
    const subtle = directCamera(beat({ motionIntensity: "subtle" }), 0, mode);
    const bold = directCamera(beat({ motionIntensity: "bold" }), 0, mode);
    expect(subtle.allowShake).toBe(false);
    expect(bold.allowShake).toBe(mode.camera.allowShake);
  });

  it("short beats get a tighter word cap than the mode's baseline allows", () => {
    const shortBeat = beat({ start: 0, end: 1.5 });
    const typography = directTypography(shortBeat, getDirectorMode("aliabdaal"));
    expect(typography.maxWordsOnScreen).toBeLessThanOrEqual(3);
  });

  it("long beats use the mode's full baseline word cap", () => {
    const longBeat = beat({ start: 0, end: 8 });
    const typography = directTypography(longBeat, getDirectorMode("aliabdaal"));
    expect(typography.maxWordsOnScreen).toBe(getDirectorMode("aliabdaal").typography.maxWordsOnScreen);
  });
});

describe("EditingDirector", () => {
  it("hook beats always get a flashWhite transition regardless of mode default", () => {
    const mode = getDirectorMode("minimal"); // minimal's default transition is maskReveal
    const editing = directEditing(beat({ purpose: "hook" }), mode, 1);
    expect(editing.transitionId).toBe("flashWhite");
  });

  it("non-hook beats use the mode's default transition", () => {
    const mode = getDirectorMode("minimal");
    const editing = directEditing(beat({ purpose: "problem" }), mode, 1);
    expect(editing.transitionId).toBe(mode.transitionId);
  });

  it("rhythm multiplier scales cut duration proportionally", () => {
    const mode = getDirectorMode("sarion");
    const fast = directEditing(beat({}), mode, 0.5);
    const slow = directEditing(beat({}), mode, 1.5);
    expect(fast.cutDurationFrames).toBeLessThan(slow.cutDurationFrames);
  });

  it("short beats always read as dense scene density regardless of mode baseline", () => {
    const mode = getDirectorMode("apple"); // apple's baseline is "sparse"
    const editing = directEditing(beat({ start: 0, end: 1 }), mode, 1);
    expect(editing.sceneDensity).toBe("dense");
  });
});

describe("RhythmDirector", () => {
  it("punchy purposes (hook/proof/cta) get a lower multiplier than explanatory beats", () => {
    const curve = computeRhythmCurve(makeBeats(3, (i) => ({ pace: "medium" })));
    // beat 0 is hook, beat 2 is cta per makeBeats — both punchy
    expect(curve[0]).toBeLessThan(1);
    expect(curve[2]).toBeLessThan(1);
  });

  it("detects a monotonous rhythm (3+ near-identical consecutive multipliers)", () => {
    expect(isMonotonousRhythm([1, 1, 1, 1])).toBe(true);
  });

  it("does not flag genuinely varied rhythm as monotonous", () => {
    expect(isMonotonousRhythm([0.8, 1.2, 0.7, 1.3])).toBe(false);
  });

  it("short curves (fewer than 3 beats) are never flagged as monotonous", () => {
    expect(isMonotonousRhythm([1, 1])).toBe(false);
  });
});
