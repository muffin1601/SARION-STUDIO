import type { AssetStyle, AssetVariant, IndexedAsset, VariantFormat } from "./AssetMetadata";

/**
 * Format quality ranking used when the caller doesn't care about format,
 * only "give me the best you have". Higher = preferred.
 */
const FORMAT_RANK: Record<VariantFormat, number> = {
  "3d": 6,
  lottie: 5,
  video: 4,
  svg: 3,
  webp: 2,
  png: 1,
  mp3: 0,
  ttf: 0,
};

/**
 * Style fallback chain, per the spec: 3D -> Glass -> SVG(flat) -> PNG -> none.
 * "SVG" here really means "flat", since flat assets are usually vector; the
 * chain is about STYLE preference, format is ranked separately within a style.
 */
const STYLE_FALLBACK_CHAIN: AssetStyle[] = ["3d", "glass", "flat", "light", "dark", "white", "black", "neon", "minimal"];

export interface VariantQuery {
  style?: AssetStyle;
  format?: VariantFormat;
}

/**
 * Picks the best variant for a query, falling back through the style chain
 * and format ranking until something exists. Returns undefined only if the
 * asset genuinely has zero variants — callers (AssetResolver) turn that into
 * a placeholder, never a crash.
 */
export function pickBestVariant(asset: IndexedAsset, query: VariantQuery = {}): AssetVariant | undefined {
  if (!asset.variants || asset.variants.length === 0) return undefined;

  // 1. exact style + format match
  if (query.style && query.format) {
    const exact = asset.variants.find((v) => v.style === query.style && v.format === query.format);
    if (exact) return exact;
  }

  // 2. exact style match, best format available
  if (query.style) {
    const sameStyle = asset.variants.filter((v) => v.style === query.style);
    if (sameStyle.length) return byBestFormat(sameStyle);
  }

  // 3. walk the style fallback chain
  for (const fallbackStyle of STYLE_FALLBACK_CHAIN) {
    const candidates = asset.variants.filter((v) => v.style === fallbackStyle);
    if (candidates.length) return byBestFormat(candidates);
  }

  // 4. anything at all
  return byBestFormat(asset.variants);
}

function byBestFormat(variants: AssetVariant[]): AssetVariant {
  return [...variants].sort((a, b) => (FORMAT_RANK[b.format] ?? 0) - (FORMAT_RANK[a.format] ?? 0))[0];
}

export function listAvailableStyles(asset: IndexedAsset): AssetStyle[] {
  return Array.from(new Set(asset.variants.map((v) => v.style)));
}
