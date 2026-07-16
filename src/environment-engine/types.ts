export interface EnvironmentProfile {
  id: string;
  name: string;
  description: string;
  features: string[];
  lightingNote: string;
  floorMaterial: string;
  aesthetic: string;
  createdAt: string;
  updatedAt: string;
  /** Phase 4 "Environment Lock" fields — additive/optional, same rationale as
   * `CharacterProfile`'s lock fields. */
  referenceImagePaths?: string[];
  locked?: boolean;
}

export type EnvironmentBrief = Pick<EnvironmentProfile, "name"> & { notes?: string };
