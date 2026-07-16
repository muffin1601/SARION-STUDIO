import { listJobsForProject } from "./jobs";
import { readLogs, readEvents, readMetrics } from "./productionCore";
import { readGenerationQueue, readGenerationHistory } from "./generation";
import { buildTimeline, findResumePoint } from "@engine/production-core/ProductionTimeline";
import { AdapterRegistry } from "@engine/model-adapters/AdapterRegistry";
import type { JobLike } from "@engine/production-core/types";

export interface ProductionDiagnostics {
  jobs: JobLike[];
  currentStage: { stageIndex: number; stageName: string } | null;
  timeline: ReturnType<typeof buildTimeline>;
  logs: ReturnType<typeof readLogs>;
  events: ReturnType<typeof readEvents>;
  metrics: ReturnType<typeof readMetrics>;
  errors: ReturnType<typeof readLogs>;
  providerHealth: ReturnType<typeof AdapterRegistry.describeHealth>;
  queue: ReturnType<typeof readGenerationQueue>;
}

/** Assembles the real diagnostics view from every artifact the earlier phases + this phase's
 * wiring already produce — no separate diagnostics data model, just a read-side aggregation. */
export function getProductionDiagnostics(projectId: string): ProductionDiagnostics {
  const jobs = listJobsForProject(projectId);
  const latestRunningOrLast = jobs.find((j) => j.status === "running" || j.status === "queued") ?? jobs[0] ?? null;
  const events = readEvents(projectId);
  const logs = readLogs(projectId);
  const history = readGenerationHistory(projectId);

  return {
    jobs,
    currentStage: latestRunningOrLast ? findResumePoint(latestRunningOrLast) : null,
    timeline: latestRunningOrLast ? buildTimeline(latestRunningOrLast, events) : [],
    logs,
    events,
    metrics: readMetrics(projectId),
    errors: logs.filter((l) => l.level === "error"),
    providerHealth: AdapterRegistry.describeHealth(history),
    queue: readGenerationQueue(projectId),
  };
}
