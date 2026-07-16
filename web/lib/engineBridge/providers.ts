import fs from "fs";
import { providerFeedbackPath } from "./projects";
import { buildProviderRegistry } from "./providerRegistration";
import { readGenerationHistory, readUnifiedAssets, updateQueueItem, readGenerationQueue } from "./generation";
import { evaluateRegistryHealth } from "@engine/provider-layer/ProviderHealthMonitor";
import { benchmarkAllProviders } from "@engine/provider-layer/ProviderBenchmark";
import { computeAllProviderAnalytics } from "@engine/provider-layer/ProviderMetrics";
import { summarizeCostByProvider } from "@engine/provider-layer/ProviderCostManager";
import { checkQuota } from "@engine/provider-layer/ProviderQuotaManager";
import { computeCategoryPerformance, type ProviderFeedbackEntry } from "@engine/provider-layer/LearningEngine";
import type { CinematicPresetId } from "@engine/cinematic-library/CinematicPresets";

function readJson<T>(file: string, fallback: T): T {
  if (!fs.existsSync(file)) return fallback;
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

export function readProviderFeedback(projectId: string): ProviderFeedbackEntry[] {
  return readJson(providerFeedbackPath(projectId), []);
}

export function appendProviderFeedback(projectId: string, entry: ProviderFeedbackEntry): ProviderFeedbackEntry[] {
  const feedback = [...readProviderFeedback(projectId), entry];
  fs.writeFileSync(providerFeedbackPath(projectId), JSON.stringify(feedback, null, 2));
  return feedback;
}

export interface ProviderOverview {
  registry: ReturnType<typeof buildProviderRegistry>;
  health: ReturnType<typeof evaluateRegistryHealth>;
  benchmarks: ReturnType<typeof benchmarkAllProviders>;
  analytics: ReturnType<typeof computeAllProviderAnalytics>;
  costs: ReturnType<typeof summarizeCostByProvider>;
  quota: ReturnType<typeof checkQuota>[];
  categoryPerformance: ReturnType<typeof computeCategoryPerformance>;
}

/** Assembles the real Providers dashboard view from data every earlier phase (and this one)
 * already produces — no separate provider analytics data model. */
export function getProviderOverview(projectId: string): ProviderOverview {
  const registry = buildProviderRegistry();
  const history = readGenerationHistory(projectId);
  const assets = readUnifiedAssets(projectId);
  const feedback = readProviderFeedback(projectId);
  const now = new Date();

  return {
    registry,
    health: evaluateRegistryHealth(registry, history),
    benchmarks: benchmarkAllProviders(registry.map((p) => p.id), history),
    analytics: computeAllProviderAnalytics(registry.map((p) => p.id), history, assets),
    costs: summarizeCostByProvider(assets),
    quota: registry.map((p) => checkQuota(p, history, now)),
    categoryPerformance: computeCategoryPerformance(feedback),
  };
}

/** Human Review actions beyond Phase 4's approve/reject/pin — each appends a real feedback
 * record the Learning Engine reads. `category` defaults to a generic bucket when the caller
 * doesn't know the project's cinematic preset. */
export function recordHumanReview(projectId: string, itemId: string, providerId: string, approved: boolean, score: number, category: CinematicPresetId): ProviderFeedbackEntry[] {
  updateQueueItem(projectId, itemId, { approved });
  return appendProviderFeedback(projectId, { providerId, category, approved, score, createdAt: new Date().toISOString() });
}

export function lockQueueItemProvider(projectId: string, itemId: string): ReturnType<typeof readGenerationQueue> {
  return updateQueueItem(projectId, itemId, { pinned: true });
}
