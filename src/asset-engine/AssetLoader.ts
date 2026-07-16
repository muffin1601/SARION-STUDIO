import fs from "fs";
import path from "path";
import { AssetCache } from "./AssetCache";
import type { AssetVariant, IndexedAsset } from "./AssetMetadata";

export interface LoadedAsset {
  absolutePath: string;
  /** path relative to the studio's public/ dir, for staticFile()-style consumption by Remotion */
  publicPath: string;
  variant: AssetVariant;
}

/**
 * Resolves a variant to an on-disk path (and lazily reads file contents only
 * when explicitly requested via readContents). Never loads the whole asset
 * library into memory — this is invoked per-resolution, per-render.
 */
export class AssetLoader {
  private pathCache = new AssetCache<LoadedAsset>(500);
  private contentCache = new AssetCache<Buffer>(100);

  constructor(private assetsRoot: string, private publicAssetsBase = "assets") {}

  resolvePath(asset: IndexedAsset, variant: AssetVariant): LoadedAsset {
    const cacheKey = `${asset.category}/${asset.id}/${variant.style}/${variant.file}`;
    const cached = this.pathCache.get(cacheKey);
    if (cached) return cached;

    const absolutePath = path.join(asset.folder, variant.file);
    const relativeFromRoot = path.relative(this.assetsRoot, absolutePath).split(path.sep).join("/");
    const publicPath = `${this.publicAssetsBase}/${relativeFromRoot}`;

    const loaded: LoadedAsset = { absolutePath, publicPath, variant };
    this.pathCache.set(cacheKey, loaded);
    return loaded;
  }

  exists(loaded: LoadedAsset): boolean {
    return fs.existsSync(loaded.absolutePath);
  }

  /** Only reads bytes when a caller genuinely needs them (e.g. thumbnail generation). */
  readContents(loaded: LoadedAsset): Buffer {
    const cached = this.contentCache.get(loaded.absolutePath);
    if (cached) return cached;
    const buf = fs.readFileSync(loaded.absolutePath);
    this.contentCache.set(loaded.absolutePath, buf);
    return buf;
  }
}
