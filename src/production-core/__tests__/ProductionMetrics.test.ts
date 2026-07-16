import { describe, it, expect } from "vitest";
import { computeMetrics } from "../ProductionMetrics";
import type { JobLike } from "../types";
import type { HistorySummary } from "../../generation-engine/GenerationHistory";
import type { ProductionReport } from "../../director-ai/ProductionReviewEngine";

const job: JobLike = { id: "j1", startedAt: "2026-01-01T00:00:00.000Z", completedAt: "2026-01-01T00:00:10.000Z", status: "completed", stages: [] };

describe("computeMetrics", () => {
  it("computes real job duration in ms", () => {
    const metrics = computeMetrics({ renderJob: job });
    expect(metrics.renderTimeMs).toBe(10_000);
  });

  it("returns 0 duration for a job with no completedAt (still running/unknown)", () => {
    const running: JobLike = { ...job, completedAt: undefined };
    expect(computeMetrics({ renderJob: running }).renderTimeMs).toBe(0);
  });

  it("derives cache/success/retry rates from a real GenerationHistory summary", () => {
    const summary: HistorySummary = { total: 10, succeeded: 6, failed: 4, cacheHits: 3, cacheMisses: 7, totalRetries: 2 };
    const metrics = computeMetrics({ generationSummary: summary });
    expect(metrics.cacheHitRate).toBeCloseTo(0.3);
    expect(metrics.generationSuccessRate).toBeCloseTo(0.6);
    expect(metrics.retryRate).toBeCloseTo(0.2);
  });

  it("derives reuse rate and shot/asset counts from a real ProductionReport", () => {
    const report = { assetsRequired: 5, assetsMissing: 1, aiGeneratedShots: 2, reusedShots: 8 } as ProductionReport;
    const metrics = computeMetrics({ productionReport: report });
    expect(metrics.reuseRate).toBeCloseTo(0.8);
    expect(metrics.shotCount).toBe(10);
    expect(metrics.assetCount).toBe(5);
  });

  it("never fabricates fields nothing in the codebase actually measures", () => {
    const metrics = computeMetrics({});
    expect(metrics.renderFps).toBeNull();
    expect(metrics.memoryUsageMb).toBeNull();
    expect(metrics.cpuUsagePercent).toBeNull();
  });
});
