import type { VisualMemoryDocument, GeneratedShotRecord } from "./types";
import { upsertCharacter } from "../character-engine/CharacterLibrary";
import { upsertEnvironment } from "../environment-engine/EnvironmentLibrary";
import { upsertProp } from "../prop-engine/PropLibrary";
import type { CharacterProfile } from "../character-engine/types";
import type { EnvironmentProfile } from "../environment-engine/types";
import type { PropProfile } from "../prop-engine/types";

export function addCharacter(doc: VisualMemoryDocument, character: CharacterProfile): VisualMemoryDocument {
  return { ...doc, characters: upsertCharacter(doc.characters, character) };
}

export function addEnvironment(doc: VisualMemoryDocument, environment: EnvironmentProfile): VisualMemoryDocument {
  return { ...doc, environments: upsertEnvironment(doc.environments, environment) };
}

export function addProp(doc: VisualMemoryDocument, prop: PropProfile): VisualMemoryDocument {
  return { ...doc, props: upsertProp(doc.props, prop) };
}

export function recordGeneratedShot(doc: VisualMemoryDocument, record: GeneratedShotRecord): VisualMemoryDocument {
  const existingIdx = doc.generatedShots.findIndex((s) => s.shotId === record.shotId);
  const generatedShots =
    existingIdx === -1
      ? [...doc.generatedShots, record]
      : doc.generatedShots.map((s, i) => (i === existingIdx ? record : s));
  return { ...doc, generatedShots };
}

/** Deterministic content key for a shot's semantic identity — same inputs always produce the
 * same key, which is what makes reuse detection possible (`ShotDecisionEngine` looks this up
 * against `doc.generatedShots` before flagging `needsGeneration`). */
export function shotContentKey(parts: { characterIds: string[]; environmentId: string | null; propIds: string[]; shotType: string; lighting: string }): string {
  return [
    [...parts.characterIds].sort().join("+") || "none",
    parts.environmentId ?? "none",
    [...parts.propIds].sort().join("+") || "none",
    parts.shotType,
    parts.lighting,
  ].join("::");
}

export function findGeneratedShotByContentKey(doc: VisualMemoryDocument, contentKey: string): GeneratedShotRecord | undefined {
  return doc.generatedShots.find((s) => s.contentKey === contentKey);
}
