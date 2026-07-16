import fs from "fs";
import path from "path";
import { STUDIO_ROOT, PUBLIC_DIR } from "./paths";
import { readAssetOverrides, validateAssetOverrides, overrideKey } from "./assetOverrides";
import { readAssetChecklist, readChecklistStatus } from "./assetChecklist";
import { readProductionBlueprint } from "./production";
import { readGenerationQueue, readUnifiedAssets } from "./generation";
import { readVisualMemory } from "./visualMemory";
import { createDefaultAssetEngine } from "@engine/asset-engine/AssetEngine";
import { prioritizeBeatBackground } from "@engine/asset-resolver/AssetPrioritizer";
import type { ProjectConfig } from "@engine/types";

export interface AssetReportRow {
  sceneId: string;
  sceneIndex: number;
  layerId: string;
  layerType: string;
  brand: string;
  expectedName: string;
  expectedPublicPath: string | null;
  selectedName: string | null;
  selectedPublicPath: string | null;
  renderedPublicPath: string | null;
  priority: "user" | "pinned" | "exact" | "search" | "placeholder";
  status: "MATCH" | "FAILED";
  reason?: string;
}

export interface AssetResolverReport {
  rows: AssetReportRow[];
  allMatch: boolean;
  generatedAt: string;
}

function fileExists(publicPath: string | null | undefined): boolean {
  if (!publicPath) return false;
  return fs.existsSync(path.join(PUBLIC_DIR, publicPath));
}

/**
 * The pre-render audit this pipeline never had: for every asset-bearing layer, recomputes
 * what *should* be selected under the real priority rules (user override > pinned > AI exact
 * > AI search > placeholder) and compares it against what's actually persisted in
 * `project.config.json` right now, then verifies the persisted file genuinely exists on disk
 * — a selection can be correct on paper and still fail to render if the file was moved or
 * deleted after being chosen. Any row that doesn't match all three is FAILED, and per the
 * "never silently continue" requirement, `runExportPipeline` refuses to render at all when
 * this report contains a single FAILED row.
 */
export function generateAssetResolverReport(projectId: string, config: ProjectConfig): AssetResolverReport {
  const overrides = validateAssetOverrides(readAssetOverrides(projectId));
  const assetEngine = createDefaultAssetEngine(STUDIO_ROOT);
  assetEngine.reindex();

  const rows: AssetReportRow[] = [];

  config.scenes.forEach((scene, sceneIndex) => {
    scene.layers.forEach((layer) => {
      if (layer.type === "logoBadge") {
        rows.push(buildRow(scene.id, sceneIndex, layer.id, layer.type, String(layer.props.brand ?? ""), layer.props.assetRef as never, overrides, assetEngine, config.meta.themeId));
      } else if (layer.type === "iconCascade" || layer.type === "chart") {
        const brands = (layer.props.brands as string[]) ?? [];
        const assetRefs = (layer.props.assetRefs as unknown[]) ?? [];
        brands.forEach((brand, i) => {
          rows.push(buildRow(scene.id, sceneIndex, layer.id, layer.type, brand, assetRefs[i] as never, overrides, assetEngine, config.meta.themeId, i));
        });
      }
    });
  });

  return { rows, allMatch: rows.every((r) => r.status === "MATCH"), generatedAt: new Date().toISOString() };
}

function buildRow(
  sceneId: string,
  sceneIndex: number,
  layerId: string,
  layerType: string,
  brand: string,
  selected: { name?: string; publicPath?: string | null; matchedBy?: string } | undefined,
  overrides: ReturnType<typeof readAssetOverrides>,
  assetEngine: ReturnType<typeof createDefaultAssetEngine>,
  themeId: string,
  index?: number
): AssetReportRow {
  const override = overrides[overrideKey(sceneId, layerId, index)];

  let expectedName: string;
  let expectedPublicPath: string | null;
  let priority: AssetReportRow["priority"];

  if (override) {
    expectedName = override.name;
    expectedPublicPath = override.publicPath;
    priority = override.priority;
  } else {
    const resolved = assetEngine.resolveAsset({ type: "logo", name: brand, theme: themeId });
    expectedName = brand;
    expectedPublicPath = resolved.matchedBy === "placeholder" ? null : resolved.loaded.publicPath;
    priority = resolved.matchedBy;
  }

  const selectedName = selected?.name ?? null;
  const selectedPublicPath = selected?.publicPath ?? null;
  const renderedPublicPath = fileExists(selectedPublicPath) ? selectedPublicPath : null;

  let status: "MATCH" | "FAILED" = "MATCH";
  let reason: string | undefined;

  if (expectedPublicPath !== selectedPublicPath) {
    status = "FAILED";
    reason = `Expected "${expectedPublicPath ?? "placeholder"}" (priority: ${priority}) but config has "${selectedPublicPath ?? "placeholder"}" — a rebuild or override change wasn't applied.`;
  } else if (expectedPublicPath !== null && renderedPublicPath === null) {
    status = "FAILED";
    reason = `Selected asset "${selectedPublicPath}" no longer exists on disk — it will silently render as a placeholder.`;
  }

  return {
    sceneId,
    sceneIndex,
    layerId,
    layerType,
    brand,
    expectedName,
    expectedPublicPath,
    selectedName,
    selectedPublicPath,
    renderedPublicPath: expectedPublicPath === null ? null : renderedPublicPath,
    priority,
    status,
    reason,
  };
}

export interface GeneratedShotGap {
  beatId: string;
  reason: string;
}

/**
 * The Phase 5.1 companion gate to the asset-resolver report above: for every beat whose
 * blueprint shots are *all* `generate`-decision and *none* resolve above the placeholder tier
 * (no upload, no approved/reused/visual-memory generated asset), this is a truly missing
 * background — surfaced the same way a missing required checklist item is, not silently
 * rendered as an empty background. Beats with no blueprint coverage, or that already resolve via
 * an upload or any generated tier, are not gaps — this only catches the fully-missing case,
 * matching the strictness the checklist gate already applies.
 */
export function generateGeneratedShotGaps(projectId: string, config: ProjectConfig): GeneratedShotGap[] {
  const blueprint = readProductionBlueprint(projectId);
  if (!blueprint) return [];

  const checklist = readAssetChecklist(projectId);
  const checklistStatus = readChecklistStatus(projectId);
  const queue = readGenerationQueue(projectId);
  const unifiedAssets = readUnifiedAssets(projectId);
  const visualMemory = readVisualMemory(projectId);

  const gaps: GeneratedShotGap[] = [];
  for (const scene of config.scenes) {
    const generateShots = (blueprint.shotsByBeat[scene.id] ?? []).filter((s) => s.decision.action === "generate");
    if (generateShots.length === 0) continue;

    const resolution = prioritizeBeatBackground(checklist?.items ?? [], scene.id, checklistStatus, generateShots, queue, unifiedAssets, visualMemory);
    if (resolution.uploadedPublicPath) continue;

    const allMissing = resolution.shotResolutions.every((r) => r.resolved.source === "missing");
    if (allMissing) {
      gaps.push({ beatId: scene.id, reason: `${generateShots.length} shot(s) planned for this beat have no uploaded background and no usable generated asset (none approved, reused, or in visual memory).` });
    }
  }
  return gaps;
}

export interface GeneratedAssetSummary {
  beatsWithBlueprintShots: number;
  beatsUsingUploadedBackground: number;
  generatedApprovedCount: number;
  generatedReusedCount: number;
  visualMemoryHitCount: number;
  missingCount: number;
  providersUsed: string[];
}

/** Real per-beat resolution counts for the Production Report — every field is a tally over the
 * same `prioritizeBeatBackground` resolution `generateGeneratedShotGaps` and `buildProjectConfig`
 * already compute, not a separately-invented number. */
export function computeGeneratedAssetSummary(projectId: string, config: ProjectConfig): GeneratedAssetSummary {
  const blueprint = readProductionBlueprint(projectId);
  const summary: GeneratedAssetSummary = {
    beatsWithBlueprintShots: 0,
    beatsUsingUploadedBackground: 0,
    generatedApprovedCount: 0,
    generatedReusedCount: 0,
    visualMemoryHitCount: 0,
    missingCount: 0,
    providersUsed: [],
  };
  if (!blueprint) return summary;

  const checklist = readAssetChecklist(projectId);
  const checklistStatus = readChecklistStatus(projectId);
  const queue = readGenerationQueue(projectId);
  const unifiedAssets = readUnifiedAssets(projectId);
  const visualMemory = readVisualMemory(projectId);
  const providers = new Set<string>();

  for (const scene of config.scenes) {
    const generateShots = (blueprint.shotsByBeat[scene.id] ?? []).filter((s) => s.decision.action === "generate");
    if (generateShots.length === 0) continue;
    summary.beatsWithBlueprintShots++;

    const resolution = prioritizeBeatBackground(checklist?.items ?? [], scene.id, checklistStatus, generateShots, queue, unifiedAssets, visualMemory);
    if (resolution.uploadedPublicPath) {
      summary.beatsUsingUploadedBackground++;
      continue;
    }
    for (const { resolved } of resolution.shotResolutions) {
      if (resolved.source === "generated_approved") summary.generatedApprovedCount++;
      else if (resolved.source === "generated_reused") summary.generatedReusedCount++;
      else if (resolved.source === "visual_memory") summary.visualMemoryHitCount++;
      else summary.missingCount++;
      if (resolved.provider) providers.add(resolved.provider);
    }
  }
  summary.providersUsed = [...providers];
  return summary;
}

/** Plain-text rendering matching the exact requested report format — one block per asset
 * slot, "Scene N" using 1-based, human scene numbering. */
export function formatAssetResolverReport(report: AssetResolverReport): string {
  return report.rows
    .map((r) => {
      const label = (p: string | null) => p ?? "placeholder.png";
      if (r.status === "MATCH") {
        return [`Scene ${r.sceneIndex + 1} (${r.brand})`, "", "Expected Asset:", label(r.expectedPublicPath), "", "Selected Asset:", label(r.selectedPublicPath), "", "Rendered Asset:", label(r.renderedPublicPath), "", "Status:", "MATCH"].join(
          "\n"
        );
      }
      return [`Scene ${r.sceneIndex + 1} (${r.brand})`, "", "Expected:", label(r.expectedPublicPath), "", "Rendered:", label(r.renderedPublicPath), "", "Status:", "FAILED", "", `Reason: ${r.reason}`].join("\n");
    })
    .join("\n\n---\n\n");
}
