import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import { STUDIO_ROOT } from "@/lib/engineBridge/paths";
import { projectExists, storyPath } from "@/lib/engineBridge/projects";
import { createDefaultAssetEngine } from "@engine/asset-engine/AssetEngine";
import { describeAsset } from "@engine/asset-engine/describeAsset";
import { updateSuggestedAsset } from "@/lib/engineBridge/storyAssets";
import { readJsonBody } from "@/lib/http";
import type { StoryDocument, VisualSuggestion } from "@engine/story-engine/types";

function toClientShape(asset: import("@engine/asset-engine/AssetMetadata").IndexedAsset, score: number) {
  return {
    id: asset.id,
    name: asset.name,
    category: asset.category,
    score,
    // Real appearance data so a user can find/produce a visually similar replacement
    // themselves: an authored or synthesized description, plus the real tags/colors it's
    // built from (see describeAsset.ts — nothing here is invented beyond the metadata).
    description: describeAsset(asset),
    tags: asset.tags,
    colors: asset.colors,
    // Real variant file info (not just style names from getVariants()) — each variant's
    // `publicPath` is the exact path the renderer/preview actually serves from
    // public/assets/<category>/<id>/<file>, so the client never has to guess an extension.
    variants: asset.variants.map((v) => ({
      ...v,
      publicPath: `assets/${asset.category}/${asset.id}/${v.file}`,
    })),
  };
}

/**
 * Step 5 / Asset Library. Three modes:
 *  - no `q` and no `category`: returns every beat's suggested assets (from the real
 *    story.json produced by the Asset Engine's `resolveFromTranscript` during analysis) plus
 *    the real category list, so the UI can show what will appear in each scene.
 *  - `category` only (no `q`): browses every real, already-indexed asset in that category —
 *    the Asset Library's default view, not a search result.
 *  - `q` param: runs a REAL `AssetEngine.searchAssets()` query, for the "replace this asset"
 *    search box.
 */
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const assetEngine = createDefaultAssetEngine(STUDIO_ROOT);
  assetEngine.reindex();

  const query = req.nextUrl.searchParams.get("q");
  const category = req.nextUrl.searchParams.get("category") ?? undefined;

  if (query) {
    const results = assetEngine.searchAssets(query, { category: category as never, limit: 20 });
    return NextResponse.json({ results: results.map((r) => toClientShape(r.asset, r.score)) });
  }

  if (category) {
    const results = assetEngine
      .getAllAssets()
      .filter((a) => a.category === category)
      .slice(0, 60)
      .map((a) => toClientShape(a, 1));
    return NextResponse.json({ results, categories: assetEngine.getCategories() });
  }

  if (!fs.existsSync(storyPath(params.id))) {
    return NextResponse.json({ beats: [], categories: assetEngine.getCategories() });
  }

  const story: StoryDocument = JSON.parse(fs.readFileSync(storyPath(params.id), "utf-8"));
  const beats = story.beats.map((beat) => ({
    beatId: beat.id,
    headline: beat.headline,
    purpose: beat.purpose,
    assets: beat.suggestedAssets,
    durationSeconds: beat.end - beat.start,
    // Real per-beat style signals (camera/motion/pace), not a generic label repeated for
    // every scene — the same fields the AI Director/Motion Engine already act on.
    styleTags: [beat.camera.type, `${beat.motion.intensity} motion`, `${beat.pace} pace`],
  }));

  return NextResponse.json({ beats, categories: assetEngine.getCategories() });
}

/** Step 5's "Change" action — overwrites one beat's suggested asset slot in story.json
 * with a real AssetEngine result the user picked. Takes effect the next time Build runs
 * (`resolveSceneAssets` reads `suggestedAssets` at that point). */
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const parsed = await readJsonBody<{ beatId?: string; role?: VisualSuggestion["role"]; assetType?: string; assetName?: string }>(req);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;
  if (!body.beatId || !body.role || !body.assetType || !body.assetName) {
    return NextResponse.json({ error: "beatId, role, assetType, and assetName are required" }, { status: 400 });
  }

  try {
    const story = updateSuggestedAsset(params.id, body.beatId, body.role, { assetType: body.assetType, assetName: body.assetName });
    return NextResponse.json({ story });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Couldn't update asset" }, { status: 400 });
  }
}
