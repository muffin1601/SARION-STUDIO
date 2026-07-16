import type { ProductionMetrics, JobLike } from "./types";
import type { HistorySummary } from "../generation-engine/GenerationHistory";
import type { ProductionReport } from "../director-ai/ProductionReviewEngine";

export interface MetricsInput {
  planningJob?: JobLike | null; // e.g. the analyze/production-blueprint job
  compositionJob?: JobLike | null; // buildProjectConfig, when wrapped
  renderJob?: JobLike | null; // export job
  generationSummary?: HistorySummary | null;
  productionReport?: ProductionReport | null;
}

function jobDurationMs(job: JobLike | null | undefined): number {
  if (!job?.completedAt) return 0;
  return new Date(job.completedAt).getTime() - new Date(job.startedAt).getTime();
}

/**
 * Pure aggregation over data every earlier phase already produces — real `Job` timestamps
 * (`jobs.ts`), Phase 4's `GenerationHistoryDocument` summary, Phase 3's `ProductionReport`.
 * Fields nothing in this codebase actually measures (render FPS, memory, CPU — no instrumentation
 * exists anywhere) stay `null` rather than a fabricated number.
 */
export function computeMetrics(input: MetricsInput): ProductionMetrics {
  const gen = input.generationSummary;
  const report = input.productionReport;

  return {
    planningTimeMs: jobDurationMs(input.planningJob),
    generationTimeMs: 0, // generation.ts doesn't currently time itself per-item; real total awaits that instrumentation
    compositionTimeMs: jobDurationMs(input.compositionJob),
    renderTimeMs: jobDurationMs(input.renderJob),
    cacheHitRate: gen && gen.total > 0 ? gen.cacheHits / gen.total : 0,
    reuseRate: report && report.aiGeneratedShots + report.reusedShots > 0 ? report.reusedShots / (report.aiGeneratedShots + report.reusedShots) : 0,
    generationSuccessRate: gen && gen.total > 0 ? gen.succeeded / gen.total : 0,
    retryRate: gen && gen.total > 0 ? gen.totalRetries / gen.total : 0,
    assetCount: report?.assetsRequired ?? 0,
    shotCount: report ? report.aiGeneratedShots + report.reusedShots : 0,
    renderFps: null,
    memoryUsageMb: null,
    cpuUsagePercent: null,
  };
}
