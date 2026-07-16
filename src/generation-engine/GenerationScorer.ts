import type { GenerationRequest } from "./types";
import type { CharacterProfile } from "../character-engine/types";
import type { EnvironmentProfile } from "../environment-engine/types";
import { isRequestConsistentWithCharacter } from "./CharacterLock";
import { isRequestConsistentWithEnvironment } from "./EnvironmentLock";

export interface GenerationScore {
  overall: number; // 0-100
  completeness: number;
  characterConsistency: number;
  environmentConsistency: number;
  brandStyleAdherence: number;
  breakdown: string[];
}

const REQUIRED_FIELDS: Array<keyof GenerationRequest> = [
  "subject", "lighting", "lens", "composition", "movement", "emotion", "visualStyle", "aspectRatio", "resolution", "negativePrompt", "brandStyle",
];

/**
 * Scores what's actually checkable about a `GenerationRequest` WITHOUT a generated image to
 * look at (none exists — no real provider is wired) — request completeness, character/
 * environment consistency against locked profiles, and brand-style presence. This is
 * deliberately NOT a visual-quality score (hands/faces/artifacts) — that requires a real
 * generated asset and a real vision-capable adapter, neither of which exist yet.
 */
export function scoreGenerationRequest(request: GenerationRequest, characters: CharacterProfile[], environment: EnvironmentProfile | null): GenerationScore {
  const breakdown: string[] = [];

  const missingFields = REQUIRED_FIELDS.filter((f) => !request[f] || (typeof request[f] === "string" && (request[f] as string).trim() === ""));
  const completeness = Math.round(((REQUIRED_FIELDS.length - missingFields.length) / REQUIRED_FIELDS.length) * 100);
  if (missingFields.length > 0) breakdown.push(`Missing fields: ${missingFields.join(", ")}`);

  const lockedCharacters = characters.filter((c) => request.characterIds.includes(c.id) && c.locked);
  const characterConsistency =
    lockedCharacters.length === 0 ? 100 : Math.round((lockedCharacters.filter((c) => isRequestConsistentWithCharacter(request, c)).length / lockedCharacters.length) * 100);
  if (characterConsistency < 100) breakdown.push("Request drifts from a locked character's real profile fields.");

  const environmentConsistency = !environment || !environment.locked ? 100 : isRequestConsistentWithEnvironment(request, environment) ? 100 : 0;
  if (environmentConsistency < 100) breakdown.push("Request drifts from a locked environment's real profile fields.");

  const brandStyleAdherence = request.brandStyle.trim() !== "" ? 100 : 0;
  if (brandStyleAdherence < 100) breakdown.push("No brand style descriptor present in the request.");

  const overall = Math.round(completeness * 0.4 + characterConsistency * 0.25 + environmentConsistency * 0.25 + brandStyleAdherence * 0.1);

  return { overall, completeness, characterConsistency, environmentConsistency, brandStyleAdherence, breakdown };
}
