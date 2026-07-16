import type { CinematicPresetId } from "../cinematic-library/CinematicPresets";
import type { GenerationHistoryEntry } from "../generation-engine/GenerationHistory";

/** One real human/automatic review outcome, tagged with the content category it was generated
 * for — the record `LearningEngine` learns from. Persisted per-project as `provider-feedback.json`
 * (`web/lib/engineBridge/`), appended by the Human Review actions (approve/reject/replace/lock). */
export interface ProviderFeedbackEntry {
  providerId: string;
  category: CinematicPresetId;
  approved: boolean;
  score: number;
  createdAt: string;
}

export interface CategoryPerformance {
  providerId: string;
  category: CinematicPresetId;
  avgScore: number;
  approvalRate: number;
  sampleSize: number;
}

/**
 * Real per-(provider, category) performance from actual recorded feedback — reuses Phase 3's
 * `CinematicPresetId` as the category taxonomy (the PRD's "Corporate videos/AI tutorials/..."
 * list maps onto it) rather than inventing a second one. With zero feedback recorded, this
 * correctly returns an empty result — never a fabricated ranking.
 */
export function computeCategoryPerformance(feedback: ProviderFeedbackEntry[]): CategoryPerformance[] {
  const groups = new Map<string, ProviderFeedbackEntry[]>();
  for (const entry of feedback) {
    const key = `${entry.providerId}::${entry.category}`;
    const list = groups.get(key) ?? [];
    list.push(entry);
    groups.set(key, list);
  }

  return [...groups.entries()].map(([key, entries]) => {
    const [providerId, category] = key.split("::") as [string, CinematicPresetId];
    return {
      providerId,
      category,
      avgScore: entries.reduce((sum, e) => sum + e.score, 0) / entries.length,
      approvalRate: entries.filter((e) => e.approved).length / entries.length,
      sampleSize: entries.length,
    };
  });
}

/** The best-performing provider for a category, by real recorded feedback — `null` when there's
 * no real feedback for that category yet (falls back to `ProviderSelector`'s static-declared
 * ranking in that case, handled by the caller). */
export function bestProviderForCategory(feedback: ProviderFeedbackEntry[], category: CinematicPresetId): string | null {
  const performance = computeCategoryPerformance(feedback).filter((p) => p.category === category);
  if (performance.length === 0) return null;
  performance.sort((a, b) => b.avgScore * b.approvalRate - a.avgScore * a.approvalRate);
  return performance[0].providerId;
}

/** Real, history-derived quality signal `GenerationHistoryEntry.score` already carries — used
 * when no explicit human feedback exists yet but automatic critic scores do. */
export function inferFeedbackFromHistory(history: GenerationHistoryEntry[], category: CinematicPresetId, scoreThreshold: number): ProviderFeedbackEntry[] {
  return history.map((h) => ({ providerId: h.provider, category, approved: h.score >= scoreThreshold, score: h.score, createdAt: h.createdAt }));
}
