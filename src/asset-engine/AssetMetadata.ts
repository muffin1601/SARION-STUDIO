/**
 * The metadata.json schema every asset folder must (eventually) have.
 * AssetScanner reads this; AssetIndexer/AssetSearch/AssetResolver never touch
 * the filesystem directly — this shape is the contract between "assets on
 * disk" and "everything else in the engine".
 */

export type AssetCategory =
  | "logos"
  | "3d"
  | "icons"
  | "backgrounds"
  | "glass"
  | "devices"
  | "charts"
  | "money"
  | "particles"
  | "lottie"
  | "videos"
  | "music"
  | "sfx"
  | "fonts"
  | "branding";

export type AssetStyle =
  | "flat"
  | "glass"
  | "3d"
  | "dark"
  | "light"
  | "white"
  | "black"
  | "neon"
  | "minimal"
  | "luxury"
  | "cyberpunk"
  | "apple"
  | "sarion";

export type VariantFormat = "svg" | "png" | "webp" | "3d" | "lottie" | "video" | "mp3" | "ttf";

/** One concrete file for an asset — e.g. ChatGPT's "glass" style as an .svg. */
export interface AssetVariant {
  style: AssetStyle;
  format: VariantFormat;
  /** path relative to the asset's own folder */
  file: string;
  transparent?: boolean;
  resolution?: string; // e.g. "512x512", "1080x1920", "" for vector
}

export interface AssetMetadataFile {
  id: string; // stable slug, unique within category, e.g. "chatgpt"
  name: string; // display name, e.g. "ChatGPT"
  category: AssetCategory;
  tags: string[];
  keywords: string[];
  colors: string[]; // hex colors, for theme-color-matching
  themes: AssetStyle[]; // which theme ids this asset suits (best-effort, matched against Theme.id / style)
  author?: string;
  license?: string;
  priority?: number; // higher = preferred when multiple assets match a search, default 0
  quality?: "draft" | "standard" | "premium";
  /** Free-text appearance/description, authored on upload or by a human editing metadata.json —
   * shown to users so they can find/produce a visually similar replacement themselves. Optional:
   * `describeAsset()` in this package synthesizes a fallback from tags/colors/category when absent. */
  description?: string;
  variants: AssetVariant[];
}

/** Fully resolved asset record as held in memory by AssetDatabase — metadata + absolute folder path. */
export interface IndexedAsset extends AssetMetadataFile {
  folder: string; // absolute path to the asset's folder (contains metadata.json + variant files)
  autoTagged?: boolean; // true if tags/keywords were heuristically generated, not authored
}

export function emptyMetadataTemplate(id: string, name: string, category: AssetCategory): AssetMetadataFile {
  return {
    id,
    name,
    category,
    tags: [],
    keywords: [],
    colors: [],
    themes: [],
    priority: 0,
    quality: "standard",
    variants: [],
  };
}
