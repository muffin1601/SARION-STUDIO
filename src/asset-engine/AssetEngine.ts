import path from "path";
import { AssetDatabase } from "./AssetDatabase";
import { AssetLoader, type LoadedAsset } from "./AssetLoader";
import { AssetResolver, type ResolveAssetQuery, type ResolvedAsset } from "./AssetResolver";
import { searchAssets, type SearchOptions, type SearchResult } from "./AssetSearch";
import { listAvailableStyles } from "./AssetVariants";
import type { AssetCategory, AssetStyle, IndexedAsset } from "./AssetMetadata";

const MONEY_REGEX = /\$\s?\d+(?:[.,]\d+)?[kKmMbB]?/;

export interface AssetEngineOptions {
  assetsRoot: string;
  indexPath: string;
  publicAssetsBase?: string;
}

/**
 * Public facade for the whole asset system — the only module anything outside
 * `asset-engine/` should import from. Wraps AssetDatabase (metadata),
 * AssetLoader (paths + caching), AssetResolver (query -> best variant), and
 * AssetSearch (fuzzy lookup) behind a small, stable API:
 *
 *   resolveAsset(), searchAssets(), getCategories(), getVariants(), getPreview()
 *
 * plus the "AI resolver": resolveFromTranscript().
 */
export class AssetEngine {
  private db: AssetDatabase;
  private loader: AssetLoader;
  private resolver: AssetResolver;

  constructor(options: AssetEngineOptions) {
    this.db = new AssetDatabase(options.assetsRoot, options.indexPath);
    this.loader = new AssetLoader(options.assetsRoot, options.publicAssetsBase ?? "assets");
    this.resolver = new AssetResolver(this.db, this.loader);
  }

  /** Rescans /assets and rewrites asset-index.json — call after adding/editing assets. */
  reindex() {
    return this.db.rebuild();
  }

  resolveAsset(query: ResolveAssetQuery): ResolvedAsset {
    return this.resolver.resolve(query);
  }

  searchAssets(query: string, options?: SearchOptions): SearchResult[] {
    return searchAssets(this.db.getAll(), query, options);
  }

  getCategories(): AssetCategory[] {
    return this.db.getCategories();
  }

  getVariants(category: AssetCategory, id: string): AssetStyle[] {
    const asset = this.db.getById(category, id);
    return asset ? listAvailableStyles(asset) : [];
  }

  /** Best-effort preview path for an asset (used by the CLI report / a future UI grid). */
  getPreview(category: AssetCategory, id: string): LoadedAsset | undefined {
    const asset = this.db.getById(category, id);
    if (!asset) return undefined;
    const resolved = this.resolver.resolve({ type: categoryToType(category), name: asset.name });
    return resolved.matchedBy === "placeholder" ? undefined : resolved.loaded;
  }

  getAllAssets(): IndexedAsset[] {
    return this.db.getAll();
  }

  /**
   * The "AI Asset Resolver": given a line of transcript, returns the assets
   * that should visually back it. Today this is deterministic (money regex +
   * fuzzy search per significant word, deduped) rather than an LLM call — the
   * function signature is exactly what a future LLM-backed version would
   * keep, so swapping the implementation later doesn't change any caller.
   */
  resolveFromTranscript(text: string, limit = 6): ResolvedAsset[] {
    const results: ResolvedAsset[] = [];
    const seen = new Set<string>();

    const addIfNew = (resolved: ResolvedAsset) => {
      if (resolved.matchedBy === "placeholder") return;
      const key = `${resolved.asset.category}/${resolved.asset.id}`;
      if (seen.has(key)) return;
      seen.add(key);
      results.push(resolved);
    };

    if (MONEY_REGEX.test(text)) {
      addIfNew(this.resolveAsset({ type: "money", name: "dollar bill" }));
      addIfNew(this.resolveAsset({ type: "money", name: "price card" }));
    }

    const stopWords = new Set([
      "the", "a", "an", "is", "are", "and", "but", "for", "with", "so", "to", "of", "in", "on",
      "i", "you", "your", "it", "this", "that", "be", "was", "were",
    ]);
    const words = text
      .toLowerCase()
      .replace(/[^a-z0-9$\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stopWords.has(w));

    for (const word of words) {
      const hits = searchAssets(this.db.getAll(), word, { limit: 1 });
      if (hits[0]) {
        const resolved = this.resolveAsset({ type: categoryToType(hits[0].asset.category), name: hits[0].asset.name });
        addIfNew(resolved);
      }
      if (results.length >= limit) break;
    }

    return results.slice(0, limit);
  }
}

function categoryToType(category: AssetCategory): ResolveAssetQuery["type"] {
  const map: Record<AssetCategory, ResolveAssetQuery["type"]> = {
    logos: "logo",
    "3d": "device",
    icons: "icon",
    backgrounds: "background",
    glass: "glass",
    devices: "device",
    charts: "chart",
    money: "money",
    particles: "particle",
    lottie: "lottie",
    videos: "video",
    music: "music",
    sfx: "sfx",
    fonts: "font",
    branding: "brand",
  };
  return map[category];
}

/** Convenience factory matching this repo's layout: <root>/assets + <root>/asset-index.json */
export function createDefaultAssetEngine(studioRoot: string): AssetEngine {
  return new AssetEngine({
    assetsRoot: path.join(studioRoot, "assets"),
    indexPath: path.join(studioRoot, "asset-index.json"),
    publicAssetsBase: "assets",
  });
}
