import type { ProviderDeclaration, RoutingContext, RoutingDecision } from "./types";
import { findByCapability } from "./ProviderRegistry";
import { rankCandidates } from "./ProviderSelector";
import { fallbackOrder } from "./ProviderFallbackManager";
import { evaluateRegistryHealth } from "./ProviderHealthMonitor";
import { benchmarkAllProviders } from "./ProviderBenchmark";
import type { GenerationHistoryEntry } from "../generation-engine/GenerationHistory";
import { checkQuota } from "./ProviderQuotaManager";

/**
 * The single seam all generation goes through — "who is best for this request?" instead of a
 * hardcoded adapter lookup. Orchestrates the registry + selector + health monitor + benchmark +
 * quota manager into one real routing decision, including the real fallback order the caller
 * uses if its first choice fails.
 */
export function route(registry: ProviderDeclaration[], context: RoutingContext, history: GenerationHistoryEntry[], now: Date = new Date()): RoutingDecision {
  const candidates = findByCapability(registry, context.capability);
  const health = evaluateRegistryHealth(candidates, history);
  const quota = candidates.map((p) => checkQuota(p, history, now));
  const benchmarks = benchmarkAllProviders(candidates.map((p) => p.id), history);

  const ranked = rankCandidates(candidates, context, health, quota, benchmarks);

  return {
    chosen: ranked[0]?.provider ?? null,
    candidates: ranked,
    fallbackOrder: fallbackOrder(ranked),
  };
}
