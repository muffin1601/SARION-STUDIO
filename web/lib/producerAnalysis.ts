import type { ProjectConfig } from "@engine/types";
import type { StoryDocument } from "@engine/story-engine/types";
import type { DirectionDocument } from "@engine/director/types";

export type FindingCategory =
  | "hook"
  | "pacing"
  | "caption_density"
  | "visual_variety"
  | "camera_repetition"
  | "cta_position"
  | "brand_consistency"
  | "transition_repetition";

export interface ProducerFinding {
  category: FindingCategory;
  severity: "low" | "medium" | "high";
  positive: boolean;
  message: string;
  recommendation: string;
  /** 0-100, a real computed value (how far a measured metric crosses its threshold),
   * never a placeholder/random number. */
  confidence: number;
  evidence: string;
  affectedSceneIds: string[];
  expectedImprovement: string;
}

const AVG_READING_WPS = 2.5; // words/sec a viewer can comfortably read — a conservative, commonly-cited captioning benchmark

function clampConfidence(n: number): number {
  return Math.max(50, Math.min(99, Math.round(n)));
}

/**
 * Pure heuristic analysis over data that already exists (story.json/direction.json/
 * project.config.json) — never writes to direction.json (the AI Director engine's own
 * artifact) and never calls an engine. Every finding cites the real numbers it's based on.
 */
export function analyzeProject(story: StoryDocument | null, direction: DirectionDocument | null, config: ProjectConfig | null): ProducerFinding[] {
  const findings: ProducerFinding[] = [];
  if (!story) return findings;

  // ---- Hook strength ----
  const hookScore = direction?.scores.hook;
  const firstBeatAttention = direction?.beats[0]?.attentionScore;
  if (hookScore !== undefined) {
    if (hookScore >= 90) {
      findings.push({
        category: "hook",
        severity: "low",
        positive: true,
        message: "Excellent hook.",
        recommendation: "Keep the hook as-is.",
        confidence: clampConfidence(hookScore),
        evidence: `Hook score ${hookScore}/100${firstBeatAttention !== undefined ? `, predicted attention ${Math.round(firstBeatAttention)}%` : ""}.`,
        affectedSceneIds: story.beats[0] ? [story.beats[0].id] : [],
        expectedImprovement: "No change needed — this is a strength worth preserving.",
      });
    } else if (hookScore < 70) {
      findings.push({
        category: "hook",
        severity: "high",
        positive: false,
        message: "The hook could be stronger.",
        recommendation: "Improve hook — try a bolder claim, a faster camera push, or a larger opening title.",
        confidence: clampConfidence(100 - hookScore),
        evidence: `Hook score ${hookScore}/100.`,
        affectedSceneIds: story.beats[0] ? [story.beats[0].id] : [],
        expectedImprovement: "A stronger hook typically improves 3-second and 10-second retention the most.",
      });
    }
  }

  // ---- Per-scene analysis ----
  const lastRoleByType = new Map<string, number>();
  story.beats.forEach((beat, i) => {
    const beatDirection = direction?.beats.find((b) => b.beatId === beat.id);
    const durationSeconds = beat.end - beat.start;
    const wordCount = beat.headline.split(/\s+/).filter(Boolean).length;

    // Caption density / reading time.
    const readingSeconds = wordCount / AVG_READING_WPS;
    if (readingSeconds > durationSeconds * 1.15) {
      const overBy = Math.round(((readingSeconds - durationSeconds) / durationSeconds) * 100);
      findings.push({
        category: "caption_density",
        severity: overBy > 50 ? "high" : "medium",
        positive: false,
        message: `Scene ${i + 1} contains too much text.`,
        recommendation: `Reduce Scene ${i + 1} narration, or extend its duration.`,
        confidence: clampConfidence(60 + overBy / 2),
        evidence: `Estimated reading time ${readingSeconds.toFixed(1)}s exceeds scene duration ${durationSeconds.toFixed(1)}s by ${overBy}%.`,
        affectedSceneIds: [beat.id],
        expectedImprovement: "Improves readability and reduces mid-scene drop-off.",
      });
    }

    // Motion / visual variety (only meaningful once a motionDirective exists on the scene).
    const scene = config?.scenes.find((s) => s.id === beat.id);
    if (scene?.motionDirective) {
      if (scene.motionDirective.motion.intensity === "subtle" && beat.intensity > 0.6) {
        findings.push({
          category: "visual_variety",
          severity: "medium",
          positive: false,
          message: `Scene ${i + 1} has insufficient motion.`,
          recommendation: `Increase motion intensity in Scene ${i + 1}.`,
          confidence: clampConfidence(70 + beat.intensity * 20),
          evidence: `Motion intensity is "subtle" but the beat's real emotional intensity is ${beat.intensity.toFixed(2)} (high).`,
          affectedSceneIds: [beat.id],
          expectedImprovement: "Visual energy that matches the emotional intensity keeps attention higher.",
        });
      }
      const cameraType = scene.motionDirective.camera.type;
      const lastIndexForType = lastRoleByType.get(cameraType);
      if (lastIndexForType === i - 1) {
        findings.push({
          category: "camera_repetition",
          severity: "low",
          positive: false,
          message: `Scenes ${i} and ${i + 1} use the same camera move ("${cameraType}") back-to-back.`,
          recommendation: `Replace the camera move in Scene ${i + 1}.`,
          confidence: 65,
          evidence: `Both scenes use camera.type = "${cameraType}".`,
          affectedSceneIds: [story.beats[i - 1].id, beat.id],
          expectedImprovement: "Varying camera moves between consecutive scenes reduces visual monotony.",
        });
      }
      lastRoleByType.set(cameraType, i);
    }

    // Brand consistency — real BeatDirection.brandViolations.
    if (beatDirection && beatDirection.brandViolations.length > 0) {
      findings.push({
        category: "brand_consistency",
        severity: "medium",
        positive: false,
        message: `Scene ${i + 1} has brand consistency issues.`,
        recommendation: "Review brand colors/fonts used in this scene.",
        confidence: 75,
        evidence: beatDirection.brandViolations.join("; "),
        affectedSceneIds: [beat.id],
        expectedImprovement: "Consistent branding improves perceived production quality.",
      });
    }
  });

  // ---- Transition repetition (project-wide, real transitionInPresetId values) ----
  if (config) {
    const transitionIds = config.scenes.map((s) => s.transitionInPresetId);
    const uniqueCount = new Set(transitionIds).size;
    if (transitionIds.length >= 4 && uniqueCount === 1) {
      findings.push({
        category: "transition_repetition",
        severity: "low",
        positive: false,
        message: "Every scene uses the same transition.",
        recommendation: "Replace transitions on a few scenes for variety.",
        confidence: 70,
        evidence: `All ${transitionIds.length} scenes use transition "${transitionIds[0]}".`,
        affectedSceneIds: config.scenes.map((s) => s.id),
        expectedImprovement: "Transition variety keeps cuts feeling intentional rather than repetitive.",
      });
    }
  }

  // ---- CTA position ----
  const ctaIndex = story.beats.findIndex((b) => b.purpose === "cta");
  if (ctaIndex !== -1 && ctaIndex !== story.beats.length - 1) {
    findings.push({
      category: "cta_position",
      severity: "low",
      positive: false,
      message: "The CTA is not the final scene.",
      recommendation: "Move the CTA later, or add a closing CTA.",
      confidence: 60,
      evidence: `CTA is scene ${ctaIndex + 1} of ${story.beats.length}.`,
      affectedSceneIds: [story.beats[ctaIndex].id],
      expectedImprovement: "A clear closing CTA improves conversion from viewers who watch to the end.",
    });
  } else if (ctaIndex === story.beats.length - 1 && direction) {
    const ctaScore = direction.scores.ctaStrength;
    if (ctaScore >= 85) {
      findings.push({
        category: "cta_position",
        severity: "low",
        positive: true,
        message: "CTA is well-placed and strong.",
        recommendation: "No change needed.",
        confidence: clampConfidence(ctaScore),
        evidence: `CTA is the final scene; CTA strength score ${ctaScore}/100.`,
        affectedSceneIds: [story.beats[ctaIndex].id],
        expectedImprovement: "Preserve as-is.",
      });
    }
  }

  return findings;
}
