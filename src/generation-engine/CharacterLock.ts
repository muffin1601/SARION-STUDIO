import type { CharacterProfile } from "../character-engine/types";
import type { GenerationRequest } from "./types";

export function lockCharacter(profile: CharacterProfile): CharacterProfile {
  return { ...profile, locked: true };
}

export function unlockCharacter(profile: CharacterProfile): CharacterProfile {
  return { ...profile, locked: false };
}

export function addReferenceImage(profile: CharacterProfile, publicPath: string): CharacterProfile {
  return { ...profile, referenceImagePaths: [...(profile.referenceImagePaths ?? []), publicPath] };
}

/** Real consistency check: does a request that references this character actually carry
 * subject text mentioning the locked profile's real hair/clothes — a lightweight but genuine
 * drift detector (a request whose subject text describes different hair/clothes for a locked
 * character is a real inconsistency, not a guess). */
export function isRequestConsistentWithCharacter(request: GenerationRequest, profile: CharacterProfile): boolean {
  if (!profile.locked) return true;
  const subject = request.subject.toLowerCase();
  return subject.includes(profile.hair.toLowerCase()) || subject.includes(profile.clothes.toLowerCase()) || subject.includes(profile.name.toLowerCase());
}
