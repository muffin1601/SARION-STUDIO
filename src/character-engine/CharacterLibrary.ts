import type { CharacterProfile } from "./types";

export function findCharacterByName(characters: CharacterProfile[], name: string): CharacterProfile | undefined {
  return characters.find((c) => c.name.toLowerCase() === name.toLowerCase());
}

export function upsertCharacter(characters: CharacterProfile[], profile: CharacterProfile): CharacterProfile[] {
  const idx = characters.findIndex((c) => c.id === profile.id);
  if (idx === -1) return [...characters, profile];
  const next = [...characters];
  next[idx] = profile;
  return next;
}

export function removeCharacter(characters: CharacterProfile[], id: string): CharacterProfile[] {
  return characters.filter((c) => c.id !== id);
}
