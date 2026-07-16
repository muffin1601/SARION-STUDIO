import fs from "fs";
import path from "path";
import type { AssetMetadataFile, IndexedAsset } from "./AssetMetadata";

export interface ScanIssue {
  folder: string;
  reason: string;
}

export interface ScanResult {
  assets: IndexedAsset[];
  issues: ScanIssue[];
}

/**
 * Walks the /assets tree (category/asset-id/metadata.json) and returns raw
 * IndexedAsset records. This is the ONLY module that touches the filesystem
 * for discovery — AssetIndexer/AssetDatabase/AssetResolver work purely off
 * its output. Never crashes: a broken folder becomes an issue, not a throw.
 */
export function scanAssets(assetsRoot: string): ScanResult {
  const assets: IndexedAsset[] = [];
  const issues: ScanIssue[] = [];

  if (!fs.existsSync(assetsRoot)) {
    return { assets, issues: [{ folder: assetsRoot, reason: "assets root does not exist" }] };
  }

  const categories = fs.readdirSync(assetsRoot, { withFileTypes: true }).filter((d) => d.isDirectory());

  for (const categoryDir of categories) {
    const categoryPath = path.join(assetsRoot, categoryDir.name);
    const assetDirs = fs.readdirSync(categoryPath, { withFileTypes: true }).filter((d) => d.isDirectory());

    for (const assetDir of assetDirs) {
      const folder = path.join(categoryPath, assetDir.name);
      const metadataPath = path.join(folder, "metadata.json");

      if (!fs.existsSync(metadataPath)) {
        issues.push({ folder, reason: "missing metadata.json" });
        continue;
      }

      let parsed: AssetMetadataFile;
      try {
        parsed = JSON.parse(fs.readFileSync(metadataPath, "utf-8"));
      } catch (err) {
        issues.push({ folder, reason: `invalid JSON in metadata.json: ${(err as Error).message}` });
        continue;
      }

      if (!parsed.id || !parsed.name || !parsed.category) {
        issues.push({ folder, reason: "metadata.json missing required field (id/name/category)" });
        continue;
      }

      assets.push({ ...parsed, folder });
    }
  }

  return { assets, issues };
}
