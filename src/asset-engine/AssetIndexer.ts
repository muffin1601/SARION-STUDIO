import fs from "fs";
import path from "path";
import { scanAssets, type ScanIssue } from "./AssetScanner";
import type { IndexedAsset } from "./AssetMetadata";

export interface ValidationIssue {
  assetId: string;
  folder: string;
  severity: "error" | "warning";
  reason: string;
}

export interface AssetIndex {
  generatedAt: string;
  assetsRoot: string;
  totalAssets: number;
  categories: Record<string, number>;
  assets: IndexedAsset[];
  scanIssues: ScanIssue[];
  validationIssues: ValidationIssue[];
  duplicateIds: string[];
  autoTaggedCount: number;
}

/** Splits "arrow-down" / "bar-chart" into ["arrow", "down"] / ["bar", "chart"]. */
function wordsFromSlug(slug: string): string[] {
  return slug
    .split(/[-_\s]+/)
    .map((w) => w.toLowerCase())
    .filter(Boolean);
}

/**
 * Heuristic AI-auto-tagging: when an asset ships without tags/keywords, derive
 * them from its id/name/category so search still works. Pluggable — swap this
 * function's body for a real LLM call later without touching any caller.
 */
export function autoTag(asset: IndexedAsset): { tags: string[]; keywords: string[]; autoTagged: boolean } {
  if (asset.tags?.length && asset.keywords?.length) {
    return { tags: asset.tags, keywords: asset.keywords, autoTagged: false };
  }
  const nameWords = wordsFromSlug(asset.name);
  const idWords = wordsFromSlug(asset.id);
  const derivedTags = Array.from(new Set([...(asset.tags ?? []), ...nameWords, asset.category]));
  const derivedKeywords = Array.from(new Set([...(asset.keywords ?? []), asset.name.toLowerCase(), ...idWords]));
  return { tags: derivedTags, keywords: derivedKeywords, autoTagged: true };
}

function validateAsset(asset: IndexedAsset): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!asset.variants || asset.variants.length === 0) {
    issues.push({ assetId: asset.id, folder: asset.folder, severity: "error", reason: "no variants declared" });
  }

  for (const variant of asset.variants ?? []) {
    const filePath = path.join(asset.folder, variant.file);
    if (!fs.existsSync(filePath)) {
      issues.push({
        assetId: asset.id,
        folder: asset.folder,
        severity: "error",
        reason: `variant file missing on disk: ${variant.file} (style=${variant.style})`,
      });
    }
  }

  if (!asset.colors || asset.colors.length === 0) {
    issues.push({ assetId: asset.id, folder: asset.folder, severity: "warning", reason: "no colors declared" });
  }
  if (!asset.themes || asset.themes.length === 0) {
    issues.push({ assetId: asset.id, folder: asset.folder, severity: "warning", reason: "no themes declared" });
  }

  return issues;
}

/**
 * Builds the full asset-index.json: scans disk, auto-tags anything missing
 * metadata, validates every variant file actually exists, flags duplicate
 * ids. This is the "no manual indexing" step — run it any time /assets changes.
 */
export function buildAssetIndex(assetsRoot: string): AssetIndex {
  const { assets: rawAssets, issues: scanIssues } = scanAssets(assetsRoot);

  let autoTaggedCount = 0;
  const assets = rawAssets.map((asset) => {
    const { tags, keywords, autoTagged } = autoTag(asset);
    if (autoTagged) autoTaggedCount += 1;
    return { ...asset, tags, keywords, autoTagged };
  });

  const seenIds = new Map<string, number>();
  for (const asset of assets) {
    const key = `${asset.category}/${asset.id}`;
    seenIds.set(key, (seenIds.get(key) ?? 0) + 1);
  }
  const duplicateIds = [...seenIds.entries()].filter(([, count]) => count > 1).map(([id]) => id);

  const validationIssues = assets.flatMap(validateAsset);
  for (const dup of duplicateIds) {
    validationIssues.push({ assetId: dup, folder: assetsRoot, severity: "error", reason: "duplicate asset id within category" });
  }

  const categories: Record<string, number> = {};
  for (const asset of assets) {
    categories[asset.category] = (categories[asset.category] ?? 0) + 1;
  }

  return {
    generatedAt: new Date().toISOString(),
    assetsRoot,
    totalAssets: assets.length,
    categories,
    assets,
    scanIssues,
    validationIssues,
    duplicateIds,
    autoTaggedCount,
  };
}

export function writeAssetIndex(index: AssetIndex, outPath: string): void {
  fs.writeFileSync(outPath, JSON.stringify(index, null, 2));
}

export function loadAssetIndex(indexPath: string): AssetIndex {
  return JSON.parse(fs.readFileSync(indexPath, "utf-8"));
}
