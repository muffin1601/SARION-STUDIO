import type { ChecklistItem } from "../asset-engine/AssetChecklist";
import type { ResolvedChecklistAsset } from "./AssetSelector";

export interface SfxCue {
  atFrame: number;
  file: string;
  volume: number;
  fadeInFrames?: number;
  fadeOutFrames?: number;
}

export interface AudioPlan {
  sfxCues: SfxCue[];
  musicFile?: string;
  musicDucking?: { enabled: boolean; duckVolume: number };
}

/**
 * Turns resolved `sfx`/`music` checklist items into real `ProjectConfig.audio` data — replacing
 * `buildConfig.ts`'s previous hardcoded bass-hit/whoosh-by-role stub. Voice is left untouched by
 * construction: `GenericComposition.tsx`'s `<Audio>` for the voiceover is unconditional and
 * un-ducked, so nothing this planner produces can ever outrank it — "voice always highest
 * priority" is enforced by the renderer's existing structure, not a volume number here.
 */
export function planAudio(allResolvedAssets: Array<{ item: ChecklistItem; resolved: ResolvedChecklistAsset }>, fps: number): AudioPlan {
  const sfxCues: SfxCue[] = [];
  let musicFile: string | undefined;

  for (const { item, resolved } of allResolvedAssets) {
    if (item.category === "sfx") {
      sfxCues.push({
        atFrame: Math.round(item.appearsAtSeconds * fps),
        file: resolved.publicPath,
        volume: 0.7,
        fadeInFrames: Math.round(0.1 * fps),
        fadeOutFrames: Math.round(0.2 * fps),
      });
    } else if (item.category === "music" && !musicFile) {
      // First uploaded music item wins — single-upload-per-item scope, one music bed per project.
      musicFile = resolved.publicPath;
    }
  }

  return {
    sfxCues,
    musicFile,
    musicDucking: musicFile ? { enabled: true, duckVolume: 0.12 } : undefined,
  };
}
