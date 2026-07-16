export interface CharacterProfile {
  id: string;
  name: string;
  age: number;
  hair: string;
  /** Placeholder for a real face-embedding id once an image model is wired (Phase 3 scope:
   * planning only) — never fabricated as if a real embedding exists. */
  faceId: string | null;
  voice: string;
  accent: string;
  clothes: string;
  accessories: string[];
  expressions: string[];
  walkingStyle: string;
  brandRole: string;
  createdAt: string;
  updatedAt: string;
  /** Phase 4 "Character Lock" fields — additive/optional so every Phase 3 profile stays valid
   * unchanged. `referenceImagePaths` are real uploaded/generated files once any exist (never
   * fabricated paths). `locked` means future prompts must reuse this profile's fields rather
   * than drift. */
  referenceImagePaths?: string[];
  cameraPreferences?: string[];
  lightingPreferences?: string[];
  locked?: boolean;
}

export type CharacterBrief = Pick<CharacterProfile, "name" | "brandRole"> & { notes?: string };
