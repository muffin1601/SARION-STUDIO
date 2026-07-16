import type { SequencedShot } from "../shot-planner/ShotSequencer";
import type { CharacterProfile } from "../character-engine/types";
import type { EnvironmentProfile } from "../environment-engine/types";
import { lensFor } from "../camera-engine/LensEngine";
import type { LightingStyle } from "../director-ai/LightingDirector";
import type { ColorPhase } from "../color-script/ColorScriptEngine";

export interface ShotPromptProjectMeta {
  aspectRatio: string;
  fps: number;
  resolution: string;
  colorPalette: string[];
  stylePreset: string;
}

const NEGATIVE_BASE = ["watermark", "text overlay", "extra limbs", "distorted face", "low quality", "blurry"];

/** Builds one shot's fully structured prompt — every field derives from real data (the shot's
 * own plan, the referenced character/environment profiles if any, the project's real meta) —
 * nothing invented beyond what the shot/character/environment already say. */
export function buildShotPrompt(
  shot: SequencedShot,
  characters: CharacterProfile[],
  environment: EnvironmentProfile | null,
  lighting: LightingStyle,
  colorPhase: ColorPhase,
  meta: ShotPromptProjectMeta
): import("./types").ShotPrompt {
  const lens = lensFor(shot.shotType);
  const subject =
    characters.length > 0
      ? characters.map((c) => `${c.name} (${c.brandRole}, ${c.age}, ${c.hair} hair, wearing ${c.clothes})`).join("; ")
      : shot.composition;
  const environmentDesc = environment ? `${environment.name} — ${environment.description}` : "unspecified environment, matches project brand aesthetic";
  const props = shot.propNames.length > 0 ? shot.propNames : environment ? environment.features.slice(0, 3) : [];

  return {
    shotId: shot.id,
    subject,
    environment: environmentDesc,
    props,
    lighting: `${lighting.replace(/_/g, " ")}${environment ? ` — ${environment.lightingNote}` : ""}`,
    lens: `${lens.mm}mm, ${lens.depthOfField} depth of field — ${lens.note}`,
    composition: shot.composition,
    movement: shot.movement,
    emotion: shot.emotion,
    style: meta.stylePreset,
    cameraPath: `${shot.shotType.replace(/_/g, " ")} (${shot.movement})`,
    colorPalette: meta.colorPalette,
    durationSeconds: shot.durationSeconds,
    aspectRatio: meta.aspectRatio,
    frameRate: meta.fps,
    resolution: meta.resolution,
    negativePrompts: [...NEGATIVE_BASE, `inconsistent with ${colorPhase} color grading`],
  };
}
