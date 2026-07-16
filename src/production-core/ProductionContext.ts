import type { ProductionContext } from "./types";
import type { VisualMemoryDocument } from "../visual-memory/types";

export interface ProductionContextInput {
  project: { id: string; name: string; format: string; aspectRatio: string; fps: number; themeId: string };
  brand: { primaryColor: string; accentColor: string; fontHeading: string; fontBody: string };
  directorModeId: string | null;
  brandStyleDescriptor: string;
  visualMemory: VisualMemoryDocument;
  generationSettings: { maxRetries: number; scoreThreshold: number };
  cameraStyle?: string | null;
  lightingStyle?: string | null;
  goals?: string[];
}

/** Assembles the one immutable context every wrapped stage can read from — built entirely from
 * real, already-persisted per-project data (Visual Memory, StudioSettings, wizard answers).
 * Nothing here is a placeholder default standing in for missing data. */
export function buildProductionContext(input: ProductionContextInput): ProductionContext {
  return {
    project: input.project,
    brand: input.brand,
    style: { directorModeId: input.directorModeId, brandStyleDescriptor: input.brandStyleDescriptor },
    characterIds: input.visualMemory.characters.map((c) => c.id),
    locationIds: input.visualMemory.environments.map((e) => e.id),
    cameraStyle: input.cameraStyle ?? null,
    lightingStyle: input.lightingStyle ?? null,
    generationSettings: input.generationSettings,
    goals: input.goals ?? [],
    createdAt: new Date().toISOString(),
  };
}
