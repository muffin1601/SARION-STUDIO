import type { GenerationHistoryEntry } from "../generation-engine/GenerationHistory";
import type { UnifiedAsset } from "./types";

export interface ProviderAnalytics {
  providerId: string;
  usageCount: number;
  totalCost: number;
  avgLatencyMs: number;
  retries: number;
  avgQuality: number;
  cacheHits: number;
  fallbacksTriggered: number; // attempts beyond the first for this provider's requests
  successRate: number;
}

/**
 * The Production Analytics dashboard's real numbers — computed from `GenerationHistoryEntry`
 * (Phase 4, already persisted) and `UnifiedAsset` (this phase). Every field is either directly
 * measured or a real average — no placeholder numbers.
 */
export function computeProviderAnalytics(providerId: string, history: GenerationHistoryEntry[], assets: UnifiedAsset[]): ProviderAnalytics {
  const attempts = history.filter((h) => h.provider === providerId);
  const providerAssets = assets.filter((a) => a.provider === providerId);

  const usageCount = attempts.length;
  const totalCost = providerAssets.reduce((sum, a) => sum + a.cost, 0);
  const avgLatencyMs = providerAssets.length > 0 ? providerAssets.reduce((sum, a) => sum + a.generationTimeMs, 0) / providerAssets.length : 0;
  const retries = attempts.reduce((sum, h) => sum + Math.max(0, h.attempt - 1), 0);
  const avgQuality = attempts.length > 0 ? attempts.reduce((sum, h) => sum + h.score, 0) / attempts.length : 0;
  const cacheHits = attempts.filter((h) => h.fromCache).length;
  const fallbacksTriggered = attempts.filter((h) => h.attempt > 1).length;
  const successRate = attempts.length > 0 ? attempts.filter((h) => h.status === "ok").length / attempts.length : 0;

  return { providerId, usageCount, totalCost, avgLatencyMs, retries, avgQuality, cacheHits, fallbacksTriggered, successRate };
}

export function computeAllProviderAnalytics(providerIds: string[], history: GenerationHistoryEntry[], assets: UnifiedAsset[]): ProviderAnalytics[] {
  return providerIds.map((id) => computeProviderAnalytics(id, history, assets));
}
