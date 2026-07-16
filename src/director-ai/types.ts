import type { DirectionDocument } from "../director/types";
import type { SequencedShot } from "../shot-planner/ShotSequencer";
import type { ShotPrompt } from "../prompt-engine/types";
import type { ShotDecision } from "../visual-memory/ShotDecisionEngine";
import type { ContinuityFinding } from "../continuity-engine/ContinuityEngine";
import type { ColorScript } from "../color-script/ColorScriptEngine";
import type { ProductionReport } from "./ProductionReviewEngine";
import type { LightingStyle } from "./LightingDirector";

export interface ProductionShot extends SequencedShot {
  lighting: LightingStyle;
  prompt: ShotPrompt;
  decision: ShotDecision;
}

/**
 * Wraps `DirectionDocument` (existing, Phase 1's `direct()` output — never re-derived or
 * replaced) with everything Phase 3 adds on top: shots, lighting, color script, prompts,
 * continuity findings, and the production report.
 */
export interface ProductionBlueprint {
  generatedAt: string;
  direction: DirectionDocument;
  colorScript: ColorScript;
  shotsByBeat: Record<string, ProductionShot[]>;
  continuityFindings: ContinuityFinding[];
  report: ProductionReport;
}
