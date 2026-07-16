import type { CharacterProfile } from "../character-engine/types";
import type { EnvironmentProfile } from "../environment-engine/types";
import type { PropProfile } from "../prop-engine/types";
import type { ShotType } from "../camera-engine/CameraLanguage";
import type { LightingStyle } from "../director-ai/LightingDirector";

export interface GeneratedShotRecord {
  shotId: string;
  beatId: string;
  characterIds: string[];
  environmentId: string | null;
  propIds: string[];
  shotType: ShotType;
  lighting: LightingStyle;
  /** Hash of the shot's semantic content (subject+environment+lighting+shotType) — the lookup
   * key `ShotDecisionEngine` uses to detect "this exact shot already exists." */
  contentKey: string;
  generatedAt: string;
}

export interface VisualMemoryDocument {
  characters: CharacterProfile[];
  environments: EnvironmentProfile[];
  props: PropProfile[];
  generatedShots: GeneratedShotRecord[];
  uploadedAssetRefs: string[];
  presetsUsed: { cameraPresetIds: string[]; lightingPresetIds: string[]; transitionPresetIds: string[]; colorPresetIds: string[] };
}

export function emptyVisualMemory(): VisualMemoryDocument {
  return {
    characters: [],
    environments: [],
    props: [],
    generatedShots: [],
    uploadedAssetRefs: [],
    presetsUsed: { cameraPresetIds: [], lightingPresetIds: [], transitionPresetIds: [], colorPresetIds: [] },
  };
}
