import type { ProductionBlueprint, ProductionShot } from "../director-ai/types";
import type { VisualMemoryDocument } from "../visual-memory/types";
import { findCharacterByName } from "../character-engine/CharacterLibrary";
import { findEnvironmentByName } from "../environment-engine/EnvironmentLibrary";
import type { GenerationRequest } from "./types";

/** Deterministic seed from a shot id — reproducible across runs (same shot always compiles to
 * the same seed), not random, so identical requests hit the cache instead of drifting. */
function seedFromShotId(shotId: string): number {
  let h = 0;
  for (let i = 0; i < shotId.length; i++) h = (h * 31 + shotId.charCodeAt(i)) >>> 0;
  return h % 1_000_000;
}

function requestFromShot(shot: ProductionShot, brandStyle: string, visualMemory: VisualMemoryDocument): GenerationRequest {
  const p = shot.prompt;
  const characterIds = shot.characterNames.map((n) => findCharacterByName(visualMemory.characters, n)?.id).filter((id): id is string => !!id);
  const environmentId = shot.environmentName ? findEnvironmentByName(visualMemory.environments, shot.environmentName)?.id ?? null : null;

  return {
    id: `gen-${shot.id}`,
    shotId: shot.id,
    // Every Phase 3 shot carries real movement/duration (it's a video beat, never a static
    // photo request) — text_to_video is the correct modality for all of them today; a future
    // still-image use case (e.g. a thumbnail-only shot) would need a real signal to branch on,
    // not a guess, so this stays a single deliberate default rather than invented heuristics.
    modality: "text_to_video",
    subject: p.subject,
    characterIds,
    environmentId,
    props: p.props,
    lighting: p.lighting,
    lens: p.lens,
    composition: p.composition,
    movement: p.movement,
    durationSeconds: p.durationSeconds,
    emotion: p.emotion,
    visualStyle: p.style,
    aspectRatio: p.aspectRatio,
    resolution: p.resolution,
    frameRate: p.frameRate,
    negativePrompt: p.negativePrompts.join(", "),
    brandStyle,
    seed: seedFromShotId(shot.id),
    priority: shot.order === 0 ? "high" : "normal", // a beat's first shot (often the establishing shot) gets priority
  };
}

/**
 * Builds one `GenerationRequest` per shot whose `decision.action === "generate"` — the exact
 * Phase 3 seam. Shots resolved via `reuse_uploaded`/`reuse_generated` never enter this list at
 * all, which is the real "never regenerate identical content" enforcement point.
 */
export function planGenerationRequests(blueprint: ProductionBlueprint, brandStyle: string, visualMemory: VisualMemoryDocument): GenerationRequest[] {
  const requests: GenerationRequest[] = [];
  for (const shots of Object.values(blueprint.shotsByBeat)) {
    for (const shot of shots) {
      if (shot.decision.action !== "generate") continue;
      requests.push(requestFromShot(shot, brandStyle, visualMemory));
    }
  }
  return requests;
}
