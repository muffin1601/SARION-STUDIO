import fs from "fs";
import { visualMemoryPath } from "./projects";
import { getSettings } from "./settings";
import { emptyVisualMemory } from "@engine/visual-memory/types";
import { addCharacter, addEnvironment, addProp } from "@engine/visual-memory/VisualMemoryStore";
import { generateCharacterProfile } from "@engine/character-engine/CharacterGenerator";
import { generateEnvironmentProfile } from "@engine/environment-engine/EnvironmentGenerator";
import { seedDefaultProps } from "@engine/prop-engine/PropLibrary";
import type { VisualMemoryDocument } from "@engine/visual-memory/types";
import type { CharacterBrief } from "@engine/character-engine/types";
import type { EnvironmentBrief } from "@engine/environment-engine/types";
import type { PropProfile } from "@engine/prop-engine/types";

export function readVisualMemory(projectId: string): VisualMemoryDocument {
  const file = visualMemoryPath(projectId);
  if (!fs.existsSync(file)) {
    const seeded: VisualMemoryDocument = { ...emptyVisualMemory(), props: seedDefaultProps() };
    writeVisualMemory(projectId, seeded);
    return seeded;
  }
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

export function writeVisualMemory(projectId: string, doc: VisualMemoryDocument): void {
  fs.writeFileSync(visualMemoryPath(projectId), JSON.stringify(doc, null, 2));
}

export async function generateCharacterIntoMemory(projectId: string, brief: CharacterBrief): Promise<VisualMemoryDocument> {
  const settings = getSettings();
  const apiKey = process.env.GEMINI_API_KEY;
  const id = `char-${Date.now().toString(36)}`;
  const profile = await generateCharacterProfile(brief, { model: settings.copilotModel, temperature: settings.copilotTemperature, maxOutputTokens: settings.copilotMaxTokens }, apiKey, id);
  const doc = addCharacter(readVisualMemory(projectId), profile);
  writeVisualMemory(projectId, doc);
  return doc;
}

export async function generateEnvironmentIntoMemory(projectId: string, brief: EnvironmentBrief): Promise<VisualMemoryDocument> {
  const settings = getSettings();
  const apiKey = process.env.GEMINI_API_KEY;
  const id = `env-${Date.now().toString(36)}`;
  const profile = await generateEnvironmentProfile(brief, { model: settings.copilotModel, temperature: settings.copilotTemperature, maxOutputTokens: settings.copilotMaxTokens }, apiKey, id);
  const doc = addEnvironment(readVisualMemory(projectId), profile);
  writeVisualMemory(projectId, doc);
  return doc;
}

export function addCustomProp(projectId: string, name: string, category: PropProfile["category"], description: string): VisualMemoryDocument {
  const prop: PropProfile = { id: `prop-${Date.now().toString(36)}`, name, category, description, reusable: true, createdAt: new Date().toISOString() };
  const doc = addProp(readVisualMemory(projectId), prop);
  writeVisualMemory(projectId, doc);
  return doc;
}
