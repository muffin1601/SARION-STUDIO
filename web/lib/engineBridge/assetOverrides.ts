import fs from "fs";
import path from "path";
import { projectDir, PUBLIC_DIR } from "./paths";

export type AssetOverridePriority = "user" | "pinned";

export interface AssetOverrideEntry {
  priority: AssetOverridePriority;
  name: string;
  publicPath: string;
  colors: string[];
  setAt: string;
}

export type AssetOverrideMap = Record<string, AssetOverrideEntry>;

/**
 * The durable, rebuild-proof record of what a founder actually chose for a layer — the real
 * bug this closes: `buildProjectConfig` regenerates every layer's `assetRef` from scratch on
 * every rebuild (re-deriving it from `story.json`'s AI suggestions), which silently discarded
 * any asset a user picked directly in the Inspector. This file is the new source of truth
 * `resolveSceneAssets` checks FIRST, before ever asking the Asset Engine for its own opinion.
 *
 * Keyed by `${sceneId}::${layerId}` for single-asset layers (logoBadge), or
 * `${sceneId}::${layerId}::${index}` for multi-asset layers (iconCascade/chart, one key per
 * brand slot) — the same granularity the Inspector's Assets tab already edits at.
 */
function overridesPath(projectId: string): string {
  return path.join(projectDir(projectId), "asset-overrides.json");
}

export function overrideKey(sceneId: string, layerId: string, index?: number): string {
  return index === undefined ? `${sceneId}::${layerId}` : `${sceneId}::${layerId}::${index}`;
}

export function readAssetOverrides(projectId: string): AssetOverrideMap {
  const file = overridesPath(projectId);
  if (!fs.existsSync(file)) return {};
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

function writeAssetOverrides(projectId: string, overrides: AssetOverrideMap): void {
  fs.writeFileSync(overridesPath(projectId), JSON.stringify(overrides, null, 2));
}

export function setAssetOverride(
  projectId: string,
  key: string,
  entry: { name: string; publicPath: string; colors: string[] },
  priority: AssetOverridePriority
): AssetOverrideMap {
  const overrides = readAssetOverrides(projectId);
  overrides[key] = { ...entry, priority, setAt: new Date().toISOString() };
  writeAssetOverrides(projectId, overrides);
  return overrides;
}

export function clearAssetOverride(projectId: string, key: string): AssetOverrideMap {
  const overrides = readAssetOverrides(projectId);
  delete overrides[key];
  writeAssetOverrides(projectId, overrides);
  return overrides;
}

/** Drops any override whose file no longer exists on disk — a stale override (the asset was
 * deleted/moved after being selected) must never silently point the renderer at a dead path;
 * dropping it here lets normal AI resolution take over instead of failing later at render time. */
export function validateAssetOverrides(overrides: AssetOverrideMap): AssetOverrideMap {
  const valid: AssetOverrideMap = {};
  for (const [key, entry] of Object.entries(overrides)) {
    const absolute = path.join(PUBLIC_DIR, entry.publicPath);
    if (fs.existsSync(absolute)) valid[key] = entry;
  }
  return valid;
}
