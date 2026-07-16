import { AssetDatabase } from "./AssetDatabase";
import { AssetLoader, type LoadedAsset } from "./AssetLoader";
import { pickBestVariant } from "./AssetVariants";
import { searchAssets } from "./AssetSearch";
import type { AssetCategory, AssetStyle, IndexedAsset } from "./AssetMetadata";

/** The vocabulary the renderer speaks: semantic asset "type", never a filename. */
export type AssetRequestType =
  | "logo"
  | "icon"
  | "background"
  | "glass"
  | "device"
  | "chart"
  | "money"
  | "particle"
  | "lottie"
  | "video"
  | "music"
  | "sfx"
  | "font"
  | "brand";

const TYPE_TO_CATEGORY: Record<AssetRequestType, AssetCategory> = {
  logo: "logos",
  icon: "icons",
  background: "backgrounds",
  glass: "glass",
  device: "devices",
  chart: "charts",
  money: "money",
  particle: "particles",
  lottie: "lottie",
  video: "videos",
  music: "music",
  sfx: "sfx",
  font: "fonts",
  brand: "branding",
};

/** Which visual style a theme id prefers, in preference order, before AssetVariants' own fallback chain kicks in. */
const THEME_STYLE_PREFERENCE: Record<string, AssetStyle[]> = {
  sarion: ["glass", "neon", "flat"],
  "modern-tech": ["flat", "glass"],
  apple: ["light", "minimal", "flat"],
  cyberpunk: ["neon", "glass", "dark"],
  minimal: ["minimal", "light", "flat"],
  luxury: ["luxury", "dark", "flat"],
};

export interface ResolveAssetQuery {
  type: AssetRequestType;
  name: string;
  theme?: string; // Theme.id from src/presets/themes.json — resolver never imports Theme itself, just the id
  quality?: "draft" | "standard" | "premium";
  style?: AssetStyle; // explicit style override, wins over theme preference
}

export interface ResolvedAsset {
  asset: IndexedAsset;
  loaded: LoadedAsset;
  matchedBy: "exact" | "search" | "placeholder";
}

const PLACEHOLDER_ASSET: IndexedAsset = {
  id: "__placeholder__",
  name: "Placeholder",
  category: "icons",
  tags: [],
  keywords: [],
  colors: ["#3EA6FF"],
  themes: [],
  variants: [{ style: "flat", format: "svg", file: "__inline__" }],
  folder: "",
};

const PLACEHOLDER_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" rx="24" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.3)" stroke-dasharray="8 6"/></svg>';

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/**
 * The single question every Layer asks: "give me the best asset for this
 * request." Never returns a file path directly to a filename — always goes
 * through AssetDatabase (metadata lookup) -> AssetVariants (style/format
 * fallback) -> AssetLoader (path resolution + caching). Never throws; the
 * worst case is a visible placeholder, per the "never crash" requirement.
 */
export class AssetResolver {
  constructor(private db: AssetDatabase, private loader: AssetLoader) {}

  resolve(query: ResolveAssetQuery): ResolvedAsset {
    const category = TYPE_TO_CATEGORY[query.type];
    const slug = slugify(query.name);

    let asset = this.db.getById(category, slug);

    if (!asset) {
      const hits = searchAssets(this.db.getByCategory(category), query.name, { limit: 1 });
      asset = hits[0]?.asset;
    }

    if (!asset) {
      return this.placeholder();
    }

    const style = query.style ?? this.preferredStyle(query.theme);
    const variant = pickBestVariant(asset, { style });

    if (!variant) {
      return this.placeholder();
    }

    const loaded = this.loader.resolvePath(asset, variant);
    if (!this.loader.exists(loaded)) {
      return this.placeholder();
    }

    return { asset, loaded, matchedBy: asset.id === slug ? "exact" : "search" };
  }

  private preferredStyle(themeId: string | undefined): AssetStyle | undefined {
    if (!themeId) return undefined;
    return THEME_STYLE_PREFERENCE[themeId]?.[0];
  }

  private placeholder(): ResolvedAsset {
    return {
      asset: PLACEHOLDER_ASSET,
      loaded: { absolutePath: "", publicPath: "", variant: PLACEHOLDER_ASSET.variants[0] },
      matchedBy: "placeholder",
    };
  }
}

export function placeholderSvgMarkup(): string {
  return PLACEHOLDER_SVG;
}
