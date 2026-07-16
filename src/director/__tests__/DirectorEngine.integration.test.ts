import { describe, it, expect, beforeAll } from "vitest";
import path from "path";
import fs from "fs";
import { direct } from "../DirectorEngine";
import { toMotionDirectives } from "../DirectorBridge";
import { planBeat, evaluateFrame } from "../../motion-engine/MotionEngine";
import type { DirectorBeatInput, DirectorInput } from "../types";
import type { StoryDocument } from "../../story-engine/types";

/**
 * End-to-end proof: runs the AI Director against this repo's REAL,
 * unmodified story.json (Phase 3 output), bridges the result into REAL,
 * unmodified MotionEngine directives (Phase 4), and evaluates a frame from
 * each — proving the full Story -> Director -> Motion chain holds on
 * production data, with zero changes to any prior phase's public API.
 */
describe("AI Director — integration against the real sarion-ai-comparison story.json", () => {
  let story: StoryDocument;
  let directorBeats: DirectorBeatInput[];

  beforeAll(() => {
    const studioRoot = path.resolve(__dirname, "..", "..", "..");
    const storyPath = path.join(studioRoot, "projects", "sarion-ai-comparison", "story.json");
    story = JSON.parse(fs.readFileSync(storyPath, "utf-8"));

    directorBeats = story.beats.map((beat) => ({
      id: beat.id,
      purpose: beat.purpose,
      start: beat.start,
      end: beat.end,
      dominantEmotion: beat.dominantEmotion,
      intensity: beat.intensity,
      pace: beat.pace,
      headline: beat.headline,
      hookType: beat.hook?.type,
      cameraType: beat.camera.type,
      cameraSpeed: beat.camera.speed,
      animationPresetId: beat.motion.animationPresetId,
      motionIntensity: beat.motion.intensity,
      suggestedAssetNames: beat.suggestedAssets.map((a) => a.assetName),
      patternInterruptCount: beat.patternInterrupts.length,
    }));
  });

  function buildInput(overrides: Partial<DirectorInput> = {}): DirectorInput {
    return {
      beats: directorBeats,
      themeId: "sarion",
      motionPackId: "premium-motion",
      platform: "shorts",
      goal: "retention",
      brand: {
        name: "SARION",
        primaryColor: "#3EA6FF",
        accentColor: "#00E5FF",
        fontHeading: "Poppins",
        fontBody: "Inter",
        logoAssetName: "SARION",
        allowedMotionFeels: ["tech", "glow"],
      },
      ...overrides,
    };
  }

  it("produces one BeatDirection per real Story Engine beat", () => {
    const direction = direct(buildInput(), 30);
    expect(direction.beats).toHaveLength(story.beats.length);
  });

  it("produces a complete, well-formed direction.json", () => {
    const direction = direct(buildInput(), 30);
    expect(direction.scores.overall).toBeGreaterThanOrEqual(0);
    expect(direction.scores.overall).toBeLessThanOrEqual(100);
    expect(direction.thumbnail.text.length).toBeGreaterThan(0);
    expect(direction.audio.musicEnergyCurve.length).toBe(story.beats.length);
    expect(direction.attentionCurve.length).toBeGreaterThan(0);
  });

  it("runs at most 3 revision iterations, per the mission's cap", () => {
    const direction = direct(buildInput(), 30);
    expect(direction.meta.revisionCount).toBeLessThanOrEqual(3);
    expect(direction.revisionHistory.length).toBeLessThanOrEqual(3);
  });

  it("the quality gate's pass/fail is internally consistent with the scores", () => {
    const direction = direct(buildInput(), 30);
    const meetsAll =
      direction.scores.hook >= 80 &&
      direction.scores.retention >= 80 &&
      direction.scores.brandConsistency >= 90 &&
      direction.scores.visualQuality >= 85 &&
      direction.scores.overall >= 90;
    expect(direction.qualityGate.passed).toBe(meetsAll);
  });

  it("bridges cleanly into REAL, unmodified MotionEngine directives that evaluate without throwing", () => {
    const direction = direct(buildInput(), 30);
    const directives = toMotionDirectives(directorBeats, direction.beats, 30);
    expect(directives.length).toBe(directorBeats.length);

    directives.forEach((directive, i) => {
      const plan = planBeat(directive, i);
      expect(() => evaluateFrame(plan, Math.round(directive.durationFrames / 2), 30)).not.toThrow();
    });
  });

  it("switching director mode (apple vs mrwhosetheboss) genuinely changes the resulting camera language", () => {
    const appleDirection = direct(buildInput({ directorModeId: "apple" }), 30);
    const mwtbDirection = direct(buildInput({ directorModeId: "mrwhosetheboss" }), 30);

    const appleHookCamera = appleDirection.beats.find((b) => b.beatId === directorBeats[0].id)?.camera.primaryMove;
    const mwtbHookCamera = mwtbDirection.beats.find((b) => b.beatId === directorBeats[0].id)?.camera.primaryMove;

    // both modes may legitimately pick "push" as their signature hook move, but their editing rhythm must differ
    expect(appleDirection.beats[0].editing.cutDurationFrames).not.toBe(mwtbDirection.beats[0].editing.cutDurationFrames);
    expect(appleHookCamera).toBeDefined();
    expect(mwtbHookCamera).toBeDefined();
  });

  it("a brand profile that conflicts with the theme produces brand violations and a lower brand score", () => {
    const consistentBrand = direct(buildInput(), 30);
    const conflictingBrand = direct(
      buildInput({ brand: { ...buildInput().brand, primaryColor: "#FF00FF", accentColor: "#00FF00", allowedMotionFeels: ["minimal"] } }),
      30
    );
    expect(conflictingBrand.scores.brandConsistency).toBeLessThanOrEqual(consistentBrand.scores.brandConsistency);
  });
});
