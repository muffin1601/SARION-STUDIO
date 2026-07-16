import type { BeatDirection, CritiqueFinding, DirectorBeatInput } from "./types";
import { isMonotonousRhythm } from "./RhythmDirector";

const REPETITION_RUN_LENGTH = 3;

function findRepeatedRuns<T>(values: T[], key: (v: T) => string, runLength: number): number[] {
  const startIndexes: number[] = [];
  let runStart = 0;
  for (let i = 1; i <= values.length; i++) {
    const sameAsPrevious = i < values.length && key(values[i]) === key(values[i - 1]);
    if (!sameAsPrevious) {
      if (i - runStart >= runLength) startIndexes.push(runStart);
      runStart = i;
    }
  }
  return startIndexes;
}

/**
 * Simulates watching the planned video and finds concrete problems — the
 * mission's "Video Critic". Every check here is a plain, explainable rule
 * over the already-computed BeatDirection[]/DirectorBeatInput[], not a
 * black-box score; every finding carries a specific recommendation an
 * editor (or RevisionPlanner) can act on.
 */
export function critique(beats: DirectorBeatInput[], directions: BeatDirection[], rhythmCurve: number[]): CritiqueFinding[] {
  const findings: CritiqueFinding[] = [];
  const totalDuration = beats.length ? beats[beats.length - 1].end - beats[0].start : 0;

  // static_section
  beats.forEach((beat, i) => {
    const dir = directions[i];
    const duration = beat.end - beat.start;
    if (dir.camera.primaryMove === "static" && duration > 4 && beat.patternInterruptCount === 0) {
      findings.push({
        category: "static_section",
        beatId: beat.id,
        severity: duration > 7 ? "high" : "medium",
        message: `Beat "${beat.id}" holds a static camera for ${duration.toFixed(1)}s with no pattern interrupt.`,
        recommendation: "Add a pattern interrupt (zoom, asset swap, or typography change) partway through, or switch to a subtle push/pan.",
      });
    }
  });

  // weak_hook
  const hookBeat = beats.find((b) => b.purpose === "hook");
  if (hookBeat && (!hookBeat.hookType || hookBeat.hookType === "none")) {
    findings.push({
      category: "weak_hook",
      beatId: hookBeat.id,
      severity: "high",
      message: `The hook beat ("${hookBeat.headline}") doesn't use a recognized hook archetype (question/statistic/warning/etc).`,
      recommendation: "Rewrite the opening line as a bold claim, statistic, or question to earn the first 2 seconds.",
    });
  }

  // repetitive_motion (animation preset)
  for (const start of findRepeatedRuns(beats, (b) => b.animationPresetId, REPETITION_RUN_LENGTH)) {
    findings.push({
      category: "repetitive_motion",
      beatId: beats[start].id,
      severity: "medium",
      message: `${REPETITION_RUN_LENGTH}+ consecutive beats starting at "${beats[start].id}" reuse the same animation ("${beats[start].animationPresetId}").`,
      recommendation: "Vary the animation preset across consecutive beats — same motion language back-to-back reads as templated, not directed.",
    });
  }

  // camera_repetition
  for (const start of findRepeatedRuns(directions, (d) => d.camera.primaryMove, REPETITION_RUN_LENGTH)) {
    findings.push({
      category: "camera_repetition",
      beatId: directions[start].beatId,
      severity: "medium",
      message: `${REPETITION_RUN_LENGTH}+ consecutive beats use the same camera move ("${directions[start].camera.primaryMove}").`,
      recommendation: "Rotate camera moves across beats — a real edit rarely pushes-in on every single shot in a row.",
    });
  }

  // asset_repetition
  const primaryAssets = beats.map((b) => b.suggestedAssetNames[0] ?? "");
  for (const start of findRepeatedRuns(primaryAssets.map((a) => ({ a })), (v) => v.a, REPETITION_RUN_LENGTH)) {
    if (!primaryAssets[start]) continue;
    findings.push({
      category: "asset_repetition",
      beatId: beats[start].id,
      severity: "low",
      message: `The same primary asset ("${primaryAssets[start]}") appears in ${REPETITION_RUN_LENGTH}+ consecutive beats.`,
      recommendation: "Introduce a supporting or alternate asset to avoid visual fatigue on one logo/graphic.",
    });
  }

  // overused_effect (transition)
  const transitionCounts = new Map<string, number>();
  for (const d of directions) transitionCounts.set(d.editing.transitionId, (transitionCounts.get(d.editing.transitionId) ?? 0) + 1);
  for (const [transitionId, count] of transitionCounts) {
    if (directions.length >= 4 && count / directions.length > 0.7) {
      findings.push({
        category: "overused_effect",
        severity: "low",
        message: `Transition "${transitionId}" is used on ${count}/${directions.length} beats (${Math.round((count / directions.length) * 100)}%).`,
        recommendation: "Mix in a second transition type so cuts don't all read identically.",
      });
    }
  }

  // too_much_text
  beats.forEach((beat, i) => {
    const wordCount = beat.headline.split(/\s+/).filter(Boolean).length;
    const cap = directions[i].typography.maxWordsOnScreen;
    if (wordCount > cap) {
      findings.push({
        category: "too_much_text",
        beatId: beat.id,
        severity: wordCount > cap + 3 ? "high" : "medium",
        message: `Beat "${beat.id}" headline has ${wordCount} words but the directed typography caps this beat at ${cap}.`,
        recommendation: `Trim the headline to ${cap} words or fewer, or split it across two beats.`,
      });
    }
  });

  // weak_pacing
  if (isMonotonousRhythm(rhythmCurve)) {
    findings.push({
      category: "weak_pacing",
      severity: "medium",
      message: "Three or more consecutive beats share nearly identical cut-rhythm multipliers.",
      recommendation: "Vary beat duration/rhythm more — alternate punchy and breathing beats rather than a flat cadence.",
    });
  }

  // scene_imbalance
  const durations = beats.map((b) => b.end - b.start);
  const sorted = [...durations].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] || 1;
  beats.forEach((beat, i) => {
    if (durations[i] > median * 3 && durations[i] > totalDuration * 0.35) {
      findings.push({
        category: "scene_imbalance",
        beatId: beat.id,
        severity: "medium",
        message: `Beat "${beat.id}" (${durations[i].toFixed(1)}s) is disproportionately long vs. the video's median beat length (${median.toFixed(1)}s).`,
        recommendation: "Split this beat into two, or trim the underlying transcript segment.",
      });
    }
  });

  // weak_cta
  const ctaBeat = beats.find((b) => b.purpose === "cta");
  const ctaDirection = directions.find((d) => d.beatId === ctaBeat?.id);
  if (ctaBeat) {
    const ctaDuration = ctaBeat.end - ctaBeat.start;
    if (ctaDuration < 1.5) {
      findings.push({
        category: "weak_cta",
        beatId: ctaBeat.id,
        severity: "high",
        message: `The CTA beat is only ${ctaDuration.toFixed(1)}s — too short to register as a call to action.`,
        recommendation: "Extend the CTA beat to at least 2-2.5s so the ask is actually readable.",
      });
    }
    if (ctaDirection && ctaDirection.brandViolations.length > 0) {
      findings.push({
        category: "weak_cta",
        beatId: ctaBeat.id,
        severity: "high",
        message: `CTA beat has brand violations: ${ctaDirection.brandViolations.join("; ")}`,
        recommendation: "Ensure the CTA beat features the brand's own logo asset, not a generic placeholder.",
      });
    }
  } else {
    findings.push({
      category: "weak_cta",
      severity: "high",
      message: "No CTA beat found in the video at all.",
      recommendation: "Add a closing CTA beat — every video needs an explicit ask.",
    });
  }

  return findings;
}
