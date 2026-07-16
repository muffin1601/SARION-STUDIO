import type { QualityScores, AttentionCurvePoint } from "../director/types";
import type { Shot } from "../shot-planner/types";
import type { ContinuityFinding } from "../continuity-engine/ContinuityEngine";
import { scoreShotVariety } from "../shot-planner/ShotScorer";
import type { ShotDecision } from "../visual-memory/ShotDecisionEngine";

export interface ProductionReport {
  storyScore: number;
  shotVarietyScore: number;
  visualConsistencyScore: number;
  characterConsistencyScore: number;
  lightingConsistencyScore: number;
  cameraVarietyScore: number;
  transitionVarietyScore: number;
  estimatedViewerRetention: number;
  productionComplexity: "low" | "medium" | "high";
  assetsRequired: number;
  assetsMissing: number;
  aiGeneratedShots: number;
  reusedShots: number;
  blockingFindingsCount: number;
  totalFindingsCount: number;
}

function consistencyScoreFor(findings: ContinuityFinding[], category: ContinuityFinding["category"]): number {
  const relevant = findings.filter((f) => f.category === category);
  if (relevant.length === 0) return 100;
  const penalty = relevant.reduce((sum, f) => sum + (f.severity === "high" ? 25 : f.severity === "medium" ? 12 : 5), 0);
  return Math.max(0, 100 - penalty);
}

/**
 * The "Director Review" — pure aggregation over data every earlier stage already computed
 * (existing `QualityScores`/`attentionCurve` from `src/director`, `ShotScorer` per-beat variety,
 * `ContinuityEngine` findings, `ShotDecisionEngine` decisions). Nothing here re-derives
 * anything from scratch; it's a report over real upstream numbers.
 */
export function buildProductionReport(
  scores: QualityScores,
  attentionCurve: AttentionCurvePoint[],
  allShots: Shot[],
  continuityFindings: ContinuityFinding[],
  shotDecisions: ShotDecision[],
  assetsRequired: number,
  assetsMissing: number,
  transitionIds: string[]
): ProductionReport {
  const shotVariety = scoreShotVariety(allShots);
  const avgAttention = attentionCurve.length ? attentionCurve.reduce((s, p) => s + p.attention, 0) / attentionCurve.length : 0;
  const uniqueTransitions = new Set(transitionIds).size;
  const transitionVarietyScore = transitionIds.length ? Math.round((uniqueTransitions / transitionIds.length) * 100) : 100;

  const aiGeneratedShots = shotDecisions.filter((d) => d.action === "generate").length;
  const reusedShots = shotDecisions.filter((d) => d.action !== "generate").length;

  const complexity: ProductionReport["productionComplexity"] =
    allShots.length > 30 || aiGeneratedShots > 20 ? "high" : allShots.length > 12 || aiGeneratedShots > 8 ? "medium" : "low";

  return {
    storyScore: scores.overall,
    shotVarietyScore: shotVariety.score,
    visualConsistencyScore: consistencyScoreFor(continuityFindings, "missing_environment"),
    characterConsistencyScore: consistencyScoreFor(continuityFindings, "character_disappears"),
    lightingConsistencyScore: consistencyScoreFor(continuityFindings, "lighting_inconsistent"),
    cameraVarietyScore: shotVariety.score,
    transitionVarietyScore,
    estimatedViewerRetention: Math.round(avgAttention),
    productionComplexity: complexity,
    assetsRequired,
    assetsMissing,
    aiGeneratedShots,
    reusedShots,
    blockingFindingsCount: continuityFindings.filter((f) => f.blocking).length,
    totalFindingsCount: continuityFindings.length,
  };
}
