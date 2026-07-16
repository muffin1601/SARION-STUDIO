import type { GenerationHistoryEntry } from "../generation-engine/GenerationHistory";

export interface ProviderBenchmarkResult {
  providerId: string;
  attempts: number;
  successRate: number; // 0-1
  retryRate: number; // 0-1
  avgScore: number; // 0-100
  cacheHitRate: number; // 0-1
}

/**
 * Real per-provider rolling stats computed from `GenerationHistoryEntry` (already real,
 * already persisted per project by Phase 4's generation pipeline — this reads it, never
 * re-simulates it). "Speed"/"cost"/"queue time" per the PRD await real provider timing data
 * (`generationTimeMs` on `UnifiedAsset`) once a real provider exists; this function reports
 * what's genuinely measurable today (success/retry/score/cache) rather than filling those in
 * with invented numbers.
 */
export function benchmarkProvider(providerId: string, history: GenerationHistoryEntry[]): ProviderBenchmarkResult {
  const attempts = history.filter((h) => h.provider === providerId);
  if (attempts.length === 0) {
    return { providerId, attempts: 0, successRate: 0, retryRate: 0, avgScore: 0, cacheHitRate: 0 };
  }
  const successCount = attempts.filter((h) => h.status === "ok").length;
  const retries = attempts.reduce((sum, h) => sum + Math.max(0, h.attempt - 1), 0);
  const avgScore = attempts.reduce((sum, h) => sum + h.score, 0) / attempts.length;
  const cacheHits = attempts.filter((h) => h.fromCache).length;

  return {
    providerId,
    attempts: attempts.length,
    successRate: successCount / attempts.length,
    retryRate: retries / attempts.length,
    avgScore,
    cacheHitRate: cacheHits / attempts.length,
  };
}

export function benchmarkAllProviders(providerIds: string[], history: GenerationHistoryEntry[]): ProviderBenchmarkResult[] {
  return providerIds.map((id) => benchmarkProvider(id, history));
}

/** Ranks providers by a simple, transparent composite of success rate and average score — used
 * by `LearningEngine`/`ProviderSelector` to bias toward providers that have actually performed
 * well, not just their static declared `qualityScore`. */
export function rankByBenchmark(results: ProviderBenchmarkResult[]): ProviderBenchmarkResult[] {
  return [...results].sort((a, b) => b.successRate * b.avgScore - a.successRate * a.avgScore);
}
