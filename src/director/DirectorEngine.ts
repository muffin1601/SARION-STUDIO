import { inferDirectorMode } from "./CreativeDirector";
import { directCamera, directTypography } from "./VisualDirector";
import { directEditing } from "./EditingDirector";
import { computeRhythmCurve } from "./RhythmDirector";
import { computeAttentionCurve, evaluateBeatAttention } from "./AttentionDirector";
import { checkBeatBrandCompliance, checkVideoBrandCompliance } from "./BrandDirector";
import { applyPlatformConstraints } from "./PlatformDirector";
import { directThumbnail } from "./ThumbnailDirector";
import { directAudio } from "./AudioDirector";
import { critique } from "./VideoCritic";
import { scoreVideo } from "./VideoScorer";
import { evaluateQualityGate } from "./QualityGate";
import { applyRevisions, planRevisions } from "./RevisionPlanner";
import type { BeatDirection, DirectionDocument, DirectorInput, RevisionRecord } from "./types";

const MAX_REVISION_ITERATIONS = 3;
const IMPACT_PURPOSES = new Set(["hook", "proof", "cta"]);

function directInitialBeats(input: DirectorInput, fps: number): BeatDirection[] {
  const mode = inferDirectorMode(input.themeId, input.goal, input.directorModeId);
  const rhythmCurve = computeRhythmCurve(input.beats);
  const attentionCurve = computeAttentionCurve(input.beats);

  return input.beats.map((beat, i) => {
    const camera = directCamera(beat, i, mode);
    const typography = directTypography(beat, mode);
    const editing = directEditing(beat, mode, rhythmCurve[i]);
    const platformAdjusted = applyPlatformConstraints(input.platform, fps, camera, typography, editing);
    const attention = evaluateBeatAttention(beat, attentionCurve);
    const brandViolations = checkBeatBrandCompliance(beat, input.themeId, input.brand);

    const audioEmphasis: BeatDirection["audioEmphasis"] =
      IMPACT_PURPOSES.has(beat.purpose) && beat.intensity > 0.6
        ? "impact"
        : beat.intensity > 0.4
          ? "swell"
          : beat.pace === "slow"
            ? "silence"
            : "normal";

    return {
      beatId: beat.id,
      camera: platformAdjusted.camera,
      typography: platformAdjusted.typography,
      editing: platformAdjusted.editing,
      attentionScore: attention.attentionScore,
      predictedDrop: attention.predictedDrop,
      interruptSuggested: attention.interruptSuggested,
      audioEmphasis,
      brandViolations,
    };
  });
}

/**
 * The AI Director's single entry point. Orchestrates every sub-director into
 * one direction.json, then runs the Critic -> Scorer -> Gate -> Revision loop
 * (max 3 iterations, per the mission) until the quality gate passes or
 * revisions stop improving the score. Reads Story Engine beats and Motion
 * Engine's directive shape (both unmodified, imported read-only) and never
 * mutates either — DirectorBridge.ts is the only place direction.json turns
 * back into something those systems' existing APIs accept.
 */
export function direct(input: DirectorInput, fps = 30): DirectionDocument {
  const mode = inferDirectorMode(input.themeId, input.goal, input.directorModeId);
  const rhythmCurve = computeRhythmCurve(input.beats);
  const attentionCurve = computeAttentionCurve(input.beats);
  const thumbnail = directThumbnail(input.beats, mode);
  const audio = directAudio(input.beats, mode);
  const videoLevelViolations = checkVideoBrandCompliance(input.themeId, input.brand);

  let directions = directInitialBeats(input, fps);
  let findings = critique(input.beats, directions, rhythmCurve);
  let brandViolationCount = videoLevelViolations.length + directions.reduce((n, d) => n + d.brandViolations.length, 0);
  let scores = scoreVideo(findings, attentionCurve, brandViolationCount, thumbnail);
  let gate = evaluateQualityGate(scores);

  const revisionHistory: RevisionRecord[] = [];

  for (let iteration = 1; iteration <= MAX_REVISION_ITERATIONS && !gate.passed; iteration++) {
    const actions = planRevisions(findings, input.beats, directions, mode);
    if (actions.length === 0) break; // nothing left the Director can fix within its own authority

    const scoresBefore = scores;
    directions = applyRevisions(directions, actions, input.brand.logoAssetName);
    findings = critique(input.beats, directions, rhythmCurve);
    brandViolationCount = videoLevelViolations.length + directions.reduce((n, d) => n + d.brandViolations.length, 0);
    scores = scoreVideo(findings, attentionCurve, brandViolationCount, thumbnail);
    gate = evaluateQualityGate(scores);

    revisionHistory.push({ iteration, scoresBefore, actions, scoresAfter: scores });

    // stop early if a revision round genuinely made nothing better — avoid burning iterations pointlessly
    if (scores.overall <= scoresBefore.overall && iteration > 1) break;
  }

  return {
    meta: {
      directorModeId: mode.id,
      platform: input.platform,
      goal: input.goal,
      generatedAt: new Date().toISOString(),
      revisionCount: revisionHistory.length,
    },
    beats: directions,
    attentionCurve,
    thumbnail,
    audio,
    critique: findings,
    scores,
    qualityGate: gate,
    revisionHistory,
  };
}
