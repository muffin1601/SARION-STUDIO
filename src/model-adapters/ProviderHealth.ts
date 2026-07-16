import type { GenerationHistoryEntry } from "../generation-engine/GenerationHistory";

export type ProviderHealthStatus = "available" | "unavailable" | "slow" | "quota_exceeded" | "auth_failed" | "rate_limited";

export interface ProviderHealth {
  adapterId: string;
  status: ProviderHealthStatus;
  reason: string;
  recentAttempts: number;
  recentFailures: number;
}

/**
 * Computes a real, evidence-based health status from actual recent generation attempts for
 * this adapter — never a hardcoded "available". With zero real providers configured anywhere
 * in this repo (confirmed — see `StubAdapters.ts`), every adapter's genuinely computed status
 * is `"unavailable"` today; the moment a real provider starts succeeding, this reflects that
 * from its own real history instead of needing a manual flag flipped.
 */
export function computeProviderHealth(adapterId: string, recentHistory: GenerationHistoryEntry[]): ProviderHealth {
  const attempts = recentHistory.filter((h) => h.provider === adapterId);
  const recentAttempts = attempts.length;
  const recentFailures = attempts.filter((h) => h.status !== "ok").length;

  if (recentAttempts === 0) {
    return { adapterId, status: "unavailable", reason: "No generation attempts recorded yet for this adapter.", recentAttempts: 0, recentFailures: 0 };
  }
  if (attempts.every((h) => h.status === "not_configured")) {
    return { adapterId, status: "unavailable", reason: "No real provider is configured (StubAdapters.ts).", recentAttempts, recentFailures };
  }
  if (recentFailures === recentAttempts) {
    return { adapterId, status: "unavailable", reason: "Every recent attempt failed.", recentAttempts, recentFailures };
  }
  if (recentFailures / recentAttempts > 0.3) {
    return { adapterId, status: "slow", reason: "Elevated failure rate in recent attempts.", recentAttempts, recentFailures };
  }
  return { adapterId, status: "available", reason: "Recent attempts are succeeding.", recentAttempts, recentFailures };
}
