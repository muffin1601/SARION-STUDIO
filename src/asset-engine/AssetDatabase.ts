import fs from "fs";
import path from "path";
import { buildAssetIndex, loadAssetIndex, writeAssetIndex, type AssetIndex } from "./AssetIndexer";
import type { AssetCategory, IndexedAsset } from "./AssetMetadata";

/**
 * In-memory view over asset-index.json. Holds only metadata (small — even at
 * 10,000+ assets this is a few MB of JSON), never file contents; actual asset
 * bytes are only touched by AssetLoader on demand. Rebuilds from disk lazily,
 * on first access, not at module-import time.
 */
export class AssetDatabase {
  private index: AssetIndex | null = null;
  private byCategoryId = new Map<string, IndexedAsset>();

  constructor(private assetsRoot: string, private indexPath: string) {}

  /** Loads asset-index.json if present, else builds it fresh from disk. */
  ensureLoaded(): AssetIndex {
    if (this.index) return this.index;

    if (fs.existsSync(this.indexPath)) {
      this.index = loadAssetIndex(this.indexPath);
    } else {
      this.index = buildAssetIndex(this.assetsRoot);
    }
    this.rebuildLookup();
    return this.index;
  }

  /** Forces a fresh scan of /assets and rewrites asset-index.json. */
  rebuild(): AssetIndex {
    this.index = buildAssetIndex(this.assetsRoot);
    fs.mkdirSync(path.dirname(this.indexPath), { recursive: true });
    writeAssetIndex(this.index, this.indexPath);
    this.rebuildLookup();
    return this.index;
  }

  private rebuildLookup(): void {
    this.byCategoryId.clear();
    for (const asset of this.index?.assets ?? []) {
      this.byCategoryId.set(`${asset.category}/${asset.id}`, asset);
    }
  }

  getAll(): IndexedAsset[] {
    return this.ensureLoaded().assets;
  }

  getByCategory(category: AssetCategory): IndexedAsset[] {
    return this.getAll().filter((a) => a.category === category);
  }

  getById(category: AssetCategory, id: string): IndexedAsset | undefined {
    this.ensureLoaded();
    return this.byCategoryId.get(`${category}/${id}`);
  }

  getCategories(): AssetCategory[] {
    return Object.keys(this.ensureLoaded().categories) as AssetCategory[];
  }
}
