import type { ProductionBlueprint } from "../director-ai/types";
import type { ProductionTimelineEntry } from "./types";

export interface RenderMetadataLike {
  durationSeconds: number;
  resolution: string;
  fps: number;
  fileSizeBytes: number;
}

export interface ProductionSnapshot {
  blueprint: Pick<ProductionBlueprint, "colorScript" | "continuityFindings" | "report">;
  shotPlan: Array<{ beatId: string; shotIds: string[]; shotTypes: string[] }>;
  prompts: Array<{ shotId: string; subject: string; lighting: string; lens: string }>;
  timeline: ProductionTimelineEntry[];
  renderMetadata: RenderMetadataLike | null;
}

/**
 * Captures one comparable snapshot of a production's real planning output — used by snapshot
 * regression tests to detect unintended drift across changes (e.g. a `CategoryRules.ts` edit
 * silently changing every shot's zone). Deliberately excludes fields that are expected to
 * differ run-to-run (timestamps, generated ids) so genuine content changes are what shows up
 * in a diff, not noise.
 */
export function buildProductionSnapshot(blueprint: ProductionBlueprint, timeline: ProductionTimelineEntry[], renderMetadata: RenderMetadataLike | null): ProductionSnapshot {
  const shotPlan = Object.entries(blueprint.shotsByBeat).map(([beatId, shots]) => ({
    beatId,
    shotIds: shots.map((s) => s.id),
    shotTypes: shots.map((s) => s.shotType),
  }));

  const prompts = Object.values(blueprint.shotsByBeat)
    .flat()
    .map((s) => ({ shotId: s.id, subject: s.prompt.subject, lighting: s.prompt.lighting, lens: s.prompt.lens }));

  return {
    blueprint: { colorScript: blueprint.colorScript, continuityFindings: blueprint.continuityFindings, report: blueprint.report },
    shotPlan,
    prompts,
    timeline: timeline.map((t) => ({ ...t, timestamp: "" })), // timestamps excluded from comparison, structure retained
    renderMetadata,
  };
}
