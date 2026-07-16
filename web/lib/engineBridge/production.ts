import fs from "fs";
import { storyPath, productionPath, getWizardAnswers } from "./projects";
import { readDirection } from "./buildConfig";
import { readVisualMemory } from "./visualMemory";
import { getSettings } from "./settings";
import { buildProductionBlueprint, type ProductionMeta } from "@engine/director-ai/DirectorEngine";
import type { StoryDocument } from "@engine/story-engine/types";
import type { DirectionDocument } from "@engine/director/types";
import type { ProductionBlueprint } from "@engine/director-ai/types";

export function readProductionBlueprint(projectId: string): ProductionBlueprint | null {
  const file = productionPath(projectId);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

function writeProductionBlueprint(projectId: string, blueprint: ProductionBlueprint): void {
  fs.writeFileSync(productionPath(projectId), JSON.stringify(blueprint, null, 2));
}

/**
 * Generates the full Phase 3 production blueprint on top of Phase 1's already-computed
 * `story.json`/`direction.json` (never re-runs the Director engine itself) plus this project's
 * Visual Memory (character/environment/prop libraries). Makes one real Gemini call per beat via
 * `ShotPlanner`.
 */
export async function generateProductionBlueprintForProject(projectId: string): Promise<ProductionBlueprint> {
  const answers = getWizardAnswers(projectId);
  if (!answers) throw new Error(`Project "${projectId}" not found`);
  if (!fs.existsSync(storyPath(projectId))) throw new Error("story.json not found — run analysis first");
  const story: StoryDocument = JSON.parse(fs.readFileSync(storyPath(projectId), "utf-8"));
  const direction = readDirection(projectId) as DirectionDocument | null;
  if (!direction) throw new Error("direction.json not found — run analysis first");

  const visualMemory = readVisualMemory(projectId);
  const settings = getSettings();
  const apiKey = process.env.GEMINI_API_KEY;

  const meta: ProductionMeta = {
    fps: answers.fps,
    aspectRatio: answers.aspectRatio,
    resolution: answers.resolution,
    directorModeId: direction.meta.directorModeId,
    colorPalette: [],
    stylePreset: `${direction.meta.directorModeId} cinematic style`,
  };

  const blueprint = await buildProductionBlueprint(
    story,
    direction,
    visualMemory,
    meta,
    { model: settings.copilotModel, temperature: settings.copilotTemperature, maxOutputTokens: settings.copilotMaxTokens },
    apiKey
  );

  writeProductionBlueprint(projectId, blueprint);
  return blueprint;
}
