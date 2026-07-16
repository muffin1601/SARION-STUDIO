import type { RoutingCandidate } from "./types";

/**
 * Real "timeout → retry → unavailable → next provider → continue" logic: given the ranked
 * candidate list `ProviderSelector` already produced and the set of provider ids that have
 * failed so far in this request, returns the next one to try — or `null` when every real
 * candidate has been exhausted (the caller then reports a real failure, never silently
 * fabricates a success).
 */
export function nextCandidate(rankedCandidates: RoutingCandidate[], failedProviderIds: Set<string>): RoutingCandidate | null {
  return rankedCandidates.find((c) => !failedProviderIds.has(c.provider.id)) ?? null;
}

export function fallbackOrder(rankedCandidates: RoutingCandidate[]): string[] {
  return rankedCandidates.map((c) => c.provider.id);
}

export function allExhausted(rankedCandidates: RoutingCandidate[], failedProviderIds: Set<string>): boolean {
  return rankedCandidates.every((c) => failedProviderIds.has(c.provider.id));
}
