import type { ProviderDeclaration, RoutingCandidate, RoutingContext } from "./types";
import { supportsRequest } from "./CapabilityMatrix";
import type { ProviderHealth } from "../model-adapters/ProviderHealth";
import type { QuotaStatus } from "./ProviderQuotaManager";
import { shouldDeprioritize } from "./ProviderQuotaManager";
import type { ProviderBenchmarkResult } from "./ProviderBenchmark";

function normalize(value: number, min: number, max: number): number {
  if (max === min) return 0.5;
  return Math.max(0, Math.min(1, (value - min) / (max - min)));
}

/**
 * The "who is best for this request?" scoring core — the PRD's Model Router decision. Every
 * factor comes from real data the provider declared or the studio actually measured (health,
 * quota, benchmark) — never a random or hardcoded pick. `offline_only` mode is a real, distinct
 * branch: it only ever considers providers marked `isRealExecution: true` (today, exactly the
 * one local fallback provider), which is what makes Offline Mode a genuine routing decision
 * instead of a special-cased escape hatch.
 */
export function rankCandidates(
  candidates: ProviderDeclaration[],
  context: RoutingContext,
  health: ProviderHealth[],
  quota: QuotaStatus[],
  benchmarks: ProviderBenchmarkResult[]
): RoutingCandidate[] {
  const healthById = new Map(health.map((h) => [h.adapterId, h]));
  const quotaById = new Map(quota.map((q) => [q.providerId, q]));
  const benchmarkById = new Map(benchmarks.map((b) => [b.providerId, b]));

  const eligible = candidates.filter((p) => supportsRequest(p, context));
  const pool = context.mode === "offline_only" ? eligible.filter((p) => p.isRealExecution) : eligible;

  const latencies = pool.map((p) => p.avgLatencyMs);
  const costs = pool.map((p) => p.costPerUnit);
  const minLatency = Math.min(...latencies, 0);
  const maxLatency = Math.max(...latencies, 1);
  const minCost = Math.min(...costs, 0);
  const maxCost = Math.max(...costs, 1);

  const scored: RoutingCandidate[] = pool.map((provider) => {
    const reasons: string[] = [];
    const h = healthById.get(provider.id);
    const q = quotaById.get(provider.id);
    const b = benchmarkById.get(provider.id);

    const qualityNorm = provider.qualityScore / 100;
    const speedNorm = 1 - normalize(provider.avgLatencyMs, minLatency, maxLatency);
    const costNorm = 1 - normalize(provider.costPerUnit, minCost, maxCost);
    const healthNorm = h?.status === "available" ? 1 : h?.status === "slow" ? 0.4 : 0;
    const retryPenalty = b ? 1 - Math.min(1, b.retryRate) : 1;
    const quotaPenalty = q && shouldDeprioritize(q) ? 0.2 : 1;

    let weights: { quality: number; cost: number; speed: number; health: number };
    switch (context.mode) {
      case "highest_quality":
        weights = { quality: 0.6, cost: 0.05, speed: 0.1, health: 0.25 };
        break;
      case "lowest_cost":
        weights = { quality: 0.1, cost: 0.6, speed: 0.05, health: 0.25 };
        break;
      case "fastest":
        weights = { quality: 0.1, cost: 0.05, speed: 0.6, health: 0.25 };
        break;
      case "offline_only":
        weights = { quality: 0.25, cost: 0.25, speed: 0.25, health: 0.25 };
        break;
      case "balanced":
      default:
        weights = { quality: 0.3, cost: 0.25, speed: 0.2, health: 0.25 };
    }

    let score =
      (weights.quality * qualityNorm + weights.cost * costNorm + weights.speed * speedNorm + weights.health * healthNorm) *
      retryPenalty *
      quotaPenalty;

    if (context.userPreferredProviderId === provider.id) {
      score = Math.min(1, score + 0.3);
      reasons.push("user-preferred provider");
    }
    if (h) reasons.push(`health: ${h.status}`);
    if (q && shouldDeprioritize(q)) reasons.push("deprioritized: near/at quota");
    if (b && b.attempts > 0) reasons.push(`benchmark: ${Math.round(b.successRate * 100)}% success over ${b.attempts} attempt(s)`);

    return { provider, score, reasons };
  });

  return scored.sort((a, b) => b.score - a.score);
}
