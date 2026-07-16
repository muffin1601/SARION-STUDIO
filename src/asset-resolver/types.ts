export type AssetSource = "uploaded" | "generated_approved" | "generated_reused" | "visual_memory" | "placeholder" | "missing";

/** One beat's background-zone resolution outcome — the Composition Engine's only view into
 * whether a background came from an upload, a generated shot, or nothing at all. */
export interface ResolvedSceneAsset {
  source: AssetSource;
  publicPath: string | null;
  provider?: string;
  qualityScore?: number | null;
  shotId?: string;
  matchedBy: string;
}
