import type { AssetMetadataFile } from "./AssetMetadata";

const STYLE_WORD: Record<string, string> = {
  flat: "flat, solid-color",
  glass: "glassmorphic, translucent",
  "3d": "3D-rendered",
  dark: "dark-mode",
  light: "light-mode",
  white: "white/monochrome",
  black: "black/monochrome",
  neon: "neon-glow",
  minimal: "minimal",
  luxury: "luxury/premium",
  cyberpunk: "cyberpunk-styled",
  apple: "Apple-style, clean",
  sarion: "SARION house-style",
};

/**
 * A real, human-readable appearance summary — either the asset's own authored `description`
 * (from upload or manually edited metadata.json), or, when absent, one composed entirely
 * from that asset's actual indexed fields (category, variant styles, colors, tags). Never
 * invents details the metadata doesn't have — an asset with no colors/tags gets a shorter,
 * plainer sentence rather than a fabricated one.
 */
export function describeAsset(asset: Pick<AssetMetadataFile, "name" | "category" | "tags" | "colors" | "variants" | "description">): string {
  if (asset.description?.trim()) return asset.description.trim();

  const styles = [...new Set(asset.variants.map((v) => v.style))];
  const styleWords = styles.map((s) => STYLE_WORD[s] ?? s);

  const parts: string[] = [];
  parts.push(styleWords.length ? `A ${styleWords.join(" / ")} ${asset.category} asset` : `A ${asset.category} asset`);

  if (asset.colors.length > 0) {
    parts.push(`in ${asset.colors.slice(0, 3).join(", ")}`);
  }

  const meaningfulTags = asset.tags.filter((t) => t !== "custom" && t !== "uploaded");
  const sentence = parts.join(" ") + (meaningfulTags.length ? `, tagged: ${meaningfulTags.slice(0, 6).join(", ")}.` : ".");

  return sentence;
}
