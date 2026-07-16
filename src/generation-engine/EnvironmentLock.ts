import type { EnvironmentProfile } from "../environment-engine/types";
import type { GenerationRequest } from "./types";

export function lockEnvironment(profile: EnvironmentProfile): EnvironmentProfile {
  return { ...profile, locked: true };
}

export function unlockEnvironment(profile: EnvironmentProfile): EnvironmentProfile {
  return { ...profile, locked: false };
}

export function addReferenceImage(profile: EnvironmentProfile, publicPath: string): EnvironmentProfile {
  return { ...profile, referenceImagePaths: [...(profile.referenceImagePaths ?? []), publicPath] };
}

export function isRequestConsistentWithEnvironment(request: GenerationRequest, profile: EnvironmentProfile): boolean {
  if (!profile.locked) return true;
  const composition = request.composition.toLowerCase();
  return composition.includes(profile.name.toLowerCase()) || profile.features.some((f) => composition.includes(f.toLowerCase())) || request.props.some((p) => profile.features.some((f) => f.toLowerCase().includes(p.toLowerCase())));
}
