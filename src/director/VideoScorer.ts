import type { AttentionCurvePoint, CritiqueCategory, CritiqueFinding, QualityScores, ThumbnailConcept } from "./types";

const SEVERITY_PENALTY: Record<"low" | "medium" | "high", number> = { low: 3, medium: 7, high: 15 };

/** Which score dimension(s) each critique category penalizes. */
const CATEGORY_DIMENSIONS: Record<CritiqueCategory, Array<keyof Omit<QualityScores, "overall">>> = {
  static_section: ["retention", "visualQuality"],
  weak_hook: ["hook"],
  repetitive_motion: ["motionQuality"],
  weak_cta: ["ctaStrength"],
  overused_effect: ["visualQuality"],
  too_much_text: ["visualQuality", "storyQuality"],
  weak_pacing: ["retention", "storyQuality"],
  asset_repetition: ["visualQuality"],
  scene_imbalance: ["storyQuality"],
  camera_repetition: ["motionQuality"],
};

const OVERALL_WEIGHTS: Record<keyof Omit<QualityScores, "overall">, number> = {
  hook: 0.15,
  retention: 0.2,
  visualQuality: 0.15,
  motionQuality: 0.1,
  storyQuality: 0.15,
  brandConsistency: 0.15,
  thumbnailQuality: 0.05,
  ctaStrength: 0.05,
};

function clamp(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

function averageAttention(curve: AttentionCurvePoint[]): number {
  if (curve.length === 0) return 100;
  return curve.reduce((sum, p) => sum + p.attention, 0) / curve.length;
}

function scoreThumbnail(thumbnail: ThumbnailConcept): number {
  let score = 100;
  if (!thumbnail.text) score -= 20;
  if (!thumbnail.focalPoint) score -= 20;
  if (thumbnail.negativeSpacePercent < 10 || thumbnail.negativeSpacePercent > 75) score -= 15;
  return clamp(score);
}

/**
 * Converts critique findings + the attention curve + brand-violation counts
 * into the 9 quality scores the mission asks for. Every point deducted is
 * traceable to a specific, named critique finding — this is a rules-based
 * scorer, not an opaque model, so a low score always comes with a "why" via
 * `critique[]` in the same direction.json.
 */
export function scoreVideo(
  findings: CritiqueFinding[],
  attentionCurve: AttentionCurvePoint[],
  brandViolationCount: number,
  thumbnail: ThumbnailConcept
): QualityScores {
  const dimensions: Record<keyof Omit<QualityScores, "overall">, number> = {
    hook: 100,
    retention: 100,
    visualQuality: 100,
    motionQuality: 100,
    storyQuality: 100,
    brandConsistency: 100,
    thumbnailQuality: scoreThumbnail(thumbnail),
    ctaStrength: 100,
  };

  for (const finding of findings) {
    const penalty = SEVERITY_PENALTY[finding.severity];
    for (const dim of CATEGORY_DIMENSIONS[finding.category]) {
      dimensions[dim] -= penalty;
    }
  }

  // retention blends the rule-based penalty score with the actual predicted attention curve average
  const attentionAvg = averageAttention(attentionCurve);
  dimensions.retention = (dimensions.retention + attentionAvg) / 2;

  dimensions.brandConsistency -= brandViolationCount * 10;

  const clamped = Object.fromEntries(
    Object.entries(dimensions).map(([k, v]) => [k, clamp(v)])
  ) as Record<keyof Omit<QualityScores, "overall">, number>;

  const overall = Object.entries(OVERALL_WEIGHTS).reduce((sum, [dim, weight]) => sum + clamped[dim as keyof typeof clamped] * weight, 0);

  return { overall: clamp(overall), ...clamped };
}
