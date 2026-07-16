import type { ProviderDeclaration } from "./types";
import type { GenerationHistoryEntry } from "../generation-engine/GenerationHistory";

export interface QuotaStatus {
  providerId: string;
  usedToday: number;
  dailyLimit: number | null;
  nearLimit: boolean; // >=80% of declared daily limit
  exhausted: boolean;
}

/** Real usage count from real history entries within the last 24h, checked against the
 * provider's own declared quota — never a simulated countdown. `dailyLimit: null` (unknown/
 * unlimited, the honest state for every stub today) always reports `nearLimit: false`. */
export function checkQuota(provider: ProviderDeclaration, history: GenerationHistoryEntry[], now: Date): QuotaStatus {
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const usedToday = history.filter((h) => h.provider === provider.id && new Date(h.createdAt) >= oneDayAgo).length;

  const dailyLimit = provider.quota.dailyLimit;
  const nearLimit = dailyLimit !== null && usedToday >= dailyLimit * 0.8;
  const exhausted = dailyLimit !== null && usedToday >= dailyLimit;

  return { providerId: provider.id, usedToday, dailyLimit, nearLimit, exhausted };
}

/** The PRD's "automatically switch providers before quota exhaustion" — a provider that's
 * exhausted or near its limit should be deprioritized by the selector, not necessarily removed
 * outright (it may still be the only option). */
export function shouldDeprioritize(status: QuotaStatus): boolean {
  return status.exhausted || status.nearLimit;
}
