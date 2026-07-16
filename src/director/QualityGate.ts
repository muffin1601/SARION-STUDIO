import type { QualityScores, QualityGateResult } from "./types";

/** The mission's hard export thresholds — do not export videos below these. */
export const QUALITY_THRESHOLDS = {
  hook: 80,
  retention: 80,
  brandConsistency: 90,
  visualQuality: 85,
  overall: 90,
};

/**
 * The final checkpoint before anything is allowed to export. Pure function —
 * given a scorecard, returns pass/fail plus the specific reasons, so a
 * caller (DirectorEngine's revision loop, or a future CI export step) always
 * knows exactly what to fix, never just a boolean.
 */
export function evaluateQualityGate(scores: QualityScores): QualityGateResult {
  const blockingReasons: string[] = [];

  if (scores.hook < QUALITY_THRESHOLDS.hook) {
    blockingReasons.push(`Hook score ${scores.hook} is below the required ${QUALITY_THRESHOLDS.hook}`);
  }
  if (scores.retention < QUALITY_THRESHOLDS.retention) {
    blockingReasons.push(`Retention score ${scores.retention} is below the required ${QUALITY_THRESHOLDS.retention}`);
  }
  if (scores.brandConsistency < QUALITY_THRESHOLDS.brandConsistency) {
    blockingReasons.push(`Brand consistency score ${scores.brandConsistency} is below the required ${QUALITY_THRESHOLDS.brandConsistency}`);
  }
  if (scores.visualQuality < QUALITY_THRESHOLDS.visualQuality) {
    blockingReasons.push(`Visual quality score ${scores.visualQuality} is below the required ${QUALITY_THRESHOLDS.visualQuality}`);
  }
  if (scores.overall < QUALITY_THRESHOLDS.overall) {
    blockingReasons.push(`Overall score ${scores.overall} is below the required ${QUALITY_THRESHOLDS.overall}`);
  }

  return { passed: blockingReasons.length === 0, blockingReasons };
}
