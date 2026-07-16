import { AssetEngine } from "../asset-engine/AssetEngine";
import type { ResolveAssetQuery } from "../asset-engine/AssetResolver";
import type { Layer, Scene } from "../types";

/** Matches `web/lib/engineBridge/assetOverrides.ts`'s persisted shape — this file stays
 * fs-agnostic (like the rest of `src/engine`), so it only receives the already-loaded,
 * already-validated map, never reads the file itself. */
export interface AssetOverrideEntry {
  priority: "user" | "pinned";
  name: string;
  publicPath: string;
  colors: string[];
}
export type AssetOverrideMap = Record<string, AssetOverrideEntry>;

export type AssetMatchKind = "user" | "pinned" | "exact" | "search" | "placeholder";

/**
 * Node-side pass that turns each layer's semantic asset request (a brand name
 * on a logoBadge/iconCascade layer) into a resolved `assetRef` — a publicPath
 * string the browser-side LayerRenderer can hand straight to Remotion's <Img>.
 *
 * This is where "the renderer asks the Asset Engine" actually happens: the
 * Asset Engine is a Node module (fs/path-based), so it must run at config-build
 * time, not inside the Remotion webpack bundle. LayerRenderer.tsx never touches
 * AssetEngine/fs — it only ever reads `layer.props.assetRef`, which is why the
 * "renderer never knows file paths" contract holds even though the actual path
 * lookup lives here.
 *
 * Priority order (never let a lower tier overwrite a higher one):
 *   1. user   — an explicit selection made in the Inspector's Assets tab
 *   2. pinned — a founder-approved AI suggestion, protected from changing on re-analysis
 *   3. exact  — the Asset Engine's own confident (id-matched) resolution
 *   4. search — the Asset Engine's fuzzy-matched resolution
 *   5. placeholder — nothing usable was found
 *
 * `overrides` is optional and defaults to none, so every existing caller (CLI scripts,
 * tests) that doesn't know about overrides keeps working unchanged.
 */
export function resolveSceneAssets(scenes: Scene[], engine: AssetEngine, themeId: string, overrides: AssetOverrideMap = {}): Scene[] {
  return scenes.map((scene) => ({
    ...scene,
    layers: scene.layers.map((layer) => resolveLayerAssets(scene.id, layer, engine, themeId, overrides)),
  }));
}

function overrideFor(overrides: AssetOverrideMap, sceneId: string, layerId: string, index?: number) {
  const key = index === undefined ? `${sceneId}::${layerId}` : `${sceneId}::${layerId}::${index}`;
  return overrides[key];
}

function resolveLayerAssets(sceneId: string, layer: Layer, engine: AssetEngine, themeId: string, overrides: AssetOverrideMap): Layer {
  if (layer.type === "logoBadge") {
    const brand = String(layer.props.brand ?? "");
    return { ...layer, props: { ...layer.props, assetRef: resolveOne(engine, "logo", brand, themeId, overrideFor(overrides, sceneId, layer.id)) } };
  }

  if (layer.type === "iconCascade") {
    const brands = (layer.props.brands as string[]) ?? [];
    return {
      ...layer,
      props: { ...layer.props, assetRefs: brands.map((b, i) => resolveOne(engine, "logo", b, themeId, overrideFor(overrides, sceneId, layer.id, i))) },
    };
  }

  if (layer.type === "chart") {
    const brands = (layer.props.brands as string[]) ?? [];
    return {
      ...layer,
      props: { ...layer.props, assetRefs: brands.map((b, i) => resolveOne(engine, "logo", b, themeId, overrideFor(overrides, sceneId, layer.id, i))) },
    };
  }

  return layer;
}

function resolveOne(engine: AssetEngine, type: ResolveAssetQuery["type"], name: string, themeId: string, override?: AssetOverrideEntry) {
  // Priority 1 & 2 — a persisted override always wins, no engine call needed at all.
  if (override) {
    return { name: override.name, publicPath: override.publicPath, colors: override.colors, matchedBy: override.priority as AssetMatchKind };
  }

  // Priority 3/4/5 — the Asset Engine's own resolution, unchanged.
  const resolved = engine.resolveAsset({ type, name, theme: themeId });
  return {
    name,
    publicPath: resolved.matchedBy === "placeholder" ? null : resolved.loaded.publicPath,
    colors: resolved.matchedBy === "placeholder" ? [] : resolved.asset.colors,
    matchedBy: resolved.matchedBy as AssetMatchKind,
  };
}
