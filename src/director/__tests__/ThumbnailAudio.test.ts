import { describe, it, expect } from "vitest";
import { directThumbnail } from "../ThumbnailDirector";
import { directAudio } from "../AudioDirector";
import { getDirectorMode } from "../CreativeDirector";
import { beat, makeBeats } from "./fixtures";

describe("ThumbnailDirector", () => {
  it("derives its concept from the hook beat, not a random beat", () => {
    // built explicitly (not via makeBeats, which always forces index 0 to "hook")
    // so there is exactly one hook beat, at index 1, distinguishable from the rest.
    const beats = [
      beat({ id: "beat-1", purpose: "problem", start: 0, end: 3 }),
      beat({ id: "beat-2", purpose: "hook", start: 3, end: 6, headline: "THE REAL HOOK HEADLINE HERE", dominantEmotion: "surprise" }),
      beat({ id: "beat-3", purpose: "demo", start: 6, end: 9 }),
      beat({ id: "beat-4", purpose: "cta", start: 9, end: 12 }),
    ];
    const thumbnail = directThumbnail(beats, getDirectorMode("sarion"));
    expect(thumbnail.emotion).toBe("surprise");
    expect(thumbnail.text.length).toBeGreaterThan(0);
  });

  it("apple mode prefers centered composition and more negative space than mrwhosetheboss", () => {
    const beats = makeBeats(3);
    const apple = directThumbnail(beats, getDirectorMode("apple"));
    const mwtb = directThumbnail(beats, getDirectorMode("mrwhosetheboss"));
    expect(apple.composition).toBe("centered");
    expect(apple.negativeSpacePercent).toBeGreaterThan(mwtb.negativeSpacePercent);
  });

  it("the safe crop note always references a valid, non-empty geometry", () => {
    const thumbnail = directThumbnail(makeBeats(2), getDirectorMode("sarion"));
    expect(thumbnail.safeCropNote.length).toBeGreaterThan(0);
    expect(thumbnail.safeCropNote).toMatch(/\d+% width/);
  });

  it("falls back to the first beat if no beat has purpose 'hook'", () => {
    const beats = makeBeats(3, () => ({ purpose: "demo" }));
    expect(() => directThumbnail(beats, getDirectorMode("sarion"))).not.toThrow();
  });
});

describe("AudioDirector", () => {
  it("produces one music energy point per beat", () => {
    const beats = makeBeats(4);
    const audio = directAudio(beats, getDirectorMode("sarion"));
    expect(audio.musicEnergyCurve).toHaveLength(4);
  });

  it("high-energy modes (mrwhosetheboss) produce higher baseline energy than calm modes (minimal)", () => {
    const beats = makeBeats(3, () => ({ intensity: 0.3 }));
    const punchy = directAudio(beats, getDirectorMode("mrwhosetheboss"));
    const calm = directAudio(beats, getDirectorMode("minimal"));
    expect(punchy.musicEnergyCurve[0].energy).toBeGreaterThan(calm.musicEnergyCurve[0].energy);
  });

  it("hook/proof/cta beats get an impact or pop SFX placement, not a plain whoosh", () => {
    const beats = makeBeats(3, (i) => (i === 0 ? { purpose: "hook" } : {}));
    const audio = directAudio(beats, getDirectorMode("sarion"));
    const hookPlacement = audio.sfxPlacements.find((p) => p.atSecond === beats[0].start);
    expect(["impact", "pop"]).toContain(hookPlacement?.type);
  });

  it("energy values always stay within [0, 1]", () => {
    const beats = makeBeats(5, () => ({ intensity: 1 }));
    const audio = directAudio(beats, getDirectorMode("mrwhosetheboss"));
    for (const point of audio.musicEnergyCurve) {
      expect(point.energy).toBeGreaterThanOrEqual(0);
      expect(point.energy).toBeLessThanOrEqual(1);
    }
  });
});
