import { computeProviderHealth, type ProviderHealth } from "../model-adapters/ProviderHealth";
import type { GenerationHistoryEntry } from "../generation-engine/GenerationHistory";
import type { ProviderDeclaration } from "./types";

/** Thin reuse of Phase 4.5's evidence-based `computeProviderHealth` (same algorithm — real
 * recent history, never a hardcoded flag), applied across the full multi-provider registry
 * instead of the single adapter it was originally scoped to. No duplicated logic. */
export function evaluateRegistryHealth(registry: ProviderDeclaration[], recentHistory: GenerationHistoryEntry[]): ProviderHealth[] {
  return registry.map((p) => computeProviderHealth(p.id, recentHistory));
}
