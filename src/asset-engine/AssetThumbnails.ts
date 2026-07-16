import fs from "fs";
import path from "path";
import type { IndexedAsset } from "./AssetMetadata";
import { pickBestVariant } from "./AssetVariants";

/**
 * Auto-thumbnail generation. For vector/raster-image variants (svg/png/webp)
 * the source file already IS a valid preview, so "generating" a preview is a
 * cheap derivation, not a re-render — no image-processing dependency needed.
 * For formats a plain file-copy can't preview (3d/lottie/video), we emit a
 * lightweight placeholder SVG stamped with the asset name so the previews/
 * folder is always complete and a future UI grid never has a broken `<img>`.
 *
 * Swap the "unsupported format" branch for a real renderer (e.g. a headless
 * Remotion/Three.js snapshot) later without touching any caller — the output
 * contract (three PNG/SVG-ish files per asset) stays the same.
 */
export interface ThumbnailResult {
  assetId: string;
  category: string;
  preview: string | null;
  transparentPreview: string | null;
  darkPreview: string | null;
  generated: boolean;
  reason?: string;
}

function placeholderPreviewSvg(label: string, bg: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="${bg}"/><text x="128" y="140" font-family="sans-serif" font-size="22" fill="#888" text-anchor="middle">${label}</text></svg>`;
}

export function generateThumbnails(asset: IndexedAsset, previewsRoot: string): ThumbnailResult {
  const outDir = path.join(previewsRoot, asset.category, asset.id);
  fs.mkdirSync(outDir, { recursive: true });

  const best = pickBestVariant(asset);
  if (!best) {
    return {
      assetId: asset.id,
      category: asset.category,
      preview: null,
      transparentPreview: null,
      darkPreview: null,
      generated: false,
      reason: "no variants to derive a preview from",
    };
  }

  const sourcePath = path.join(asset.folder, best.file);
  const previewablePreview = path.join(outDir, "preview.svg");
  const transparentPreview = path.join(outDir, "preview-transparent.svg");
  const darkPreview = path.join(outDir, "preview-dark.svg");

  if ((best.format === "svg" || best.format === "png" || best.format === "webp") && fs.existsSync(sourcePath)) {
    // Direct-copy strategy: the asset's own flat/glass art already functions as its preview.
    fs.copyFileSync(sourcePath, previewablePreview.replace(/\.svg$/, path.extname(sourcePath) || ".svg"));
    fs.writeFileSync(transparentPreview, placeholderPreviewSvg(asset.name, "transparent"));
    fs.writeFileSync(darkPreview, placeholderPreviewSvg(asset.name, "#0A0A0A"));
    return {
      assetId: asset.id,
      category: asset.category,
      preview: previewablePreview,
      transparentPreview,
      darkPreview,
      generated: true,
    };
  }

  // 3d / lottie / video / audio / font — no direct visual preview available yet.
  fs.writeFileSync(previewablePreview, placeholderPreviewSvg(`${asset.name} (${best.format})`, "#1a1a1a"));
  fs.writeFileSync(transparentPreview, placeholderPreviewSvg(asset.name, "transparent"));
  fs.writeFileSync(darkPreview, placeholderPreviewSvg(asset.name, "#0A0A0A"));
  return {
    assetId: asset.id,
    category: asset.category,
    preview: previewablePreview,
    transparentPreview,
    darkPreview,
    generated: false,
    reason: `no direct preview renderer for format "${best.format}" yet — wrote placeholder`,
  };
}

export function generateAllThumbnails(assets: IndexedAsset[], previewsRoot: string): ThumbnailResult[] {
  return assets.map((asset) => generateThumbnails(asset, previewsRoot));
}
