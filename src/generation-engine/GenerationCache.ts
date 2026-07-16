import crypto from "crypto";
import type { GenerationRequest, GenerationResult } from "./types";

export interface GenerationCacheEntry {
  promptHash: string;
  compiledPrompt: string;
  provider: string;
  model: string;
  seed: number;
  settings: Record<string, unknown>;
  result: GenerationResult;
  createdAt: string;
  reuseCount: number;
  projectIds: string[];
}

export type GenerationCacheDocument = Record<string, GenerationCacheEntry>;

/** Deterministic content hash — same compiled prompt + provider + model + seed + settings always
 * produces the same key, which is what makes cache hits real instead of coincidental. */
export function cacheKey(compiledPrompt: string, provider: string, model: string, seed: number, settings: Record<string, unknown>): string {
  const material = JSON.stringify({ compiledPrompt, provider, model, seed, settings });
  return crypto.createHash("sha256").update(material).digest("hex");
}

export function lookupCache(doc: GenerationCacheDocument, key: string): GenerationCacheEntry | null {
  return doc[key] ?? null;
}

export function recordCacheHit(doc: GenerationCacheDocument, key: string, projectId: string): GenerationCacheDocument {
  const entry = doc[key];
  if (!entry) return doc;
  const projectIds = entry.projectIds.includes(projectId) ? entry.projectIds : [...entry.projectIds, projectId];
  return { ...doc, [key]: { ...entry, reuseCount: entry.reuseCount + 1, projectIds } };
}

export function storeCacheEntry(
  doc: GenerationCacheDocument,
  key: string,
  compiledPrompt: string,
  request: GenerationRequest,
  provider: string,
  model: string,
  result: GenerationResult,
  projectId: string
): GenerationCacheDocument {
  const entry: GenerationCacheEntry = {
    promptHash: key,
    compiledPrompt,
    provider,
    model,
    seed: request.seed,
    settings: { aspectRatio: request.aspectRatio, resolution: request.resolution, frameRate: request.frameRate },
    result,
    createdAt: new Date().toISOString(),
    reuseCount: 0,
    projectIds: [projectId],
  };
  return { ...doc, [key]: entry };
}
