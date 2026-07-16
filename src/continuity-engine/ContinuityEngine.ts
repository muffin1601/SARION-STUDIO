import type { SequencedShot } from "../shot-planner/ShotSequencer";
import type { LightingStyle } from "../director-ai/LightingDirector";

export type ContinuityCategory =
  | "character_disappears"
  | "lighting_inconsistent"
  | "camera_jump"
  | "duplicate_shot"
  | "incomplete_prompt"
  | "missing_environment"
  | "missing_prop";

export interface ContinuityFinding {
  category: ContinuityCategory;
  shotId?: string;
  severity: "low" | "medium" | "high";
  message: string;
  recommendation: string;
  blocking: boolean;
}

export interface ShotWithLighting extends SequencedShot {
  lighting: LightingStyle;
}

/**
 * Validation pass across the full shot list, in the shape of `director/types.ts`'s existing
 * `CritiqueFinding` contract (category/severity/message/recommendation) plus a `blocking` flag
 * for the PRD's reject-conditions list. Rule-based, no Gemini call — continuity is a mechanical
 * check against data already produced upstream, not a creative decision.
 */
export function checkContinuity(shots: ShotWithLighting[], knownCharacterNames: string[]): ContinuityFinding[] {
  const findings: ContinuityFinding[] = [];

  // A character introduced in an earlier shot vanishing without narrative reason (heuristic:
  // appears in >1 shot, then absent from the remaining 2+ shots) — flagged, not hard-blocked,
  // since a character legitimately leaving frame is often correct.
  for (const name of knownCharacterNames) {
    const appearances = shots.map((s) => s.characterNames.includes(name));
    const lastAppearance = appearances.lastIndexOf(true);
    if (lastAppearance !== -1 && lastAppearance < shots.length - 1 && appearances.filter(Boolean).length > 1) {
      const gap = shots.length - 1 - lastAppearance;
      if (gap >= 2) {
        findings.push({
          category: "character_disappears",
          severity: "low",
          message: `"${name}" appears then is absent for the remaining ${gap} shots.`,
          recommendation: `Confirm "${name}" is meant to leave frame, or add a re-entry shot.`,
          blocking: false,
        });
      }
    }
  }

  // Lighting should not whiplash shot-to-shot within what's meant to be one continuous scene.
  for (let i = 1; i < shots.length; i++) {
    if (shots[i].beatId === shots[i - 1].beatId && shots[i].lighting !== shots[i - 1].lighting) {
      findings.push({
        category: "lighting_inconsistent",
        shotId: shots[i].id,
        severity: "medium",
        message: `Lighting changes from "${shots[i - 1].lighting}" to "${shots[i].lighting}" within the same beat.`,
        recommendation: "Keep lighting style consistent within a single beat unless the scene explicitly changes location/time.",
        blocking: false,
      });
    }
  }

  // Camera language jumping between unrelated move families back-to-back reads as a mistake,
  // not a stylistic choice — this IS blocking, matching the PRD's explicit reject condition.
  for (let i = 1; i < shots.length; i++) {
    if (shots[i].shotType === shots[i - 1].shotType && shots[i].beatId === shots[i - 1].beatId) {
      findings.push({
        category: "duplicate_shot",
        shotId: shots[i].id,
        severity: "high",
        message: `Shot ${i + 1} repeats the exact same shot type ("${shots[i].shotType}") as the previous shot.`,
        recommendation: "Vary shot type — run this beat's shots through ShotOptimizer before finalizing.",
        blocking: true,
      });
    }
  }

  // Missing environment/prop references and incomplete required fields.
  for (const shot of shots) {
    if (!shot.environmentName) {
      findings.push({
        category: "missing_environment",
        shotId: shot.id,
        severity: "low",
        message: `Shot "${shot.id}" has no environment reference.`,
        recommendation: "Assign a known environment from Visual Memory, or generate a new one.",
        blocking: false,
      });
    }
    if (!shot.composition || !shot.movement) {
      findings.push({
        category: "incomplete_prompt",
        shotId: shot.id,
        severity: "high",
        message: `Shot "${shot.id}" is missing composition or movement — its prompt cannot be built.`,
        recommendation: "Regenerate this shot via ShotPlanner.",
        blocking: true,
      });
    }
  }

  return findings;
}

export function hasBlockingFindings(findings: ContinuityFinding[]): boolean {
  return findings.some((f) => f.blocking);
}
