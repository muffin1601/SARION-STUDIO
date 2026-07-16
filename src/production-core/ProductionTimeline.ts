import type { JobLike, ProductionEvent, ProductionTimelineEntry } from "./types";

/** Builds one chronological timeline from a real `Job`'s stages plus any persisted production
 * events for the same run — both real, already-produced data (`jobs.ts`'s file-backed store,
 * `production-events.json`), not a new parallel history. */
export function buildTimeline(job: JobLike, events: ProductionEvent[]): ProductionTimelineEntry[] {
  const stageEntries: ProductionTimelineEntry[] = job.stages.map((stage) => ({
    timestamp: job.startedAt,
    stage: stage.name,
    status: stage.status,
    message: stage.message,
  }));

  const eventEntries: ProductionTimelineEntry[] = events.map((e) => ({
    timestamp: e.timestamp,
    stage: e.stageName,
    status: "completed",
    message: `${e.name} (${e.sourceEngine})`,
  }));

  return [...stageEntries, ...eventEntries].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}

/** Real resume-point detection: the first stage that hasn't completed yet — used both by the
 * debug dashboard's "Current Stage" display and by `runGenerationForProject`'s resume logic. */
export function findResumePoint(job: JobLike): { stageIndex: number; stageName: string } | null {
  const idx = job.stages.findIndex((s) => s.status !== "completed");
  if (idx === -1) return null;
  return { stageIndex: idx, stageName: job.stages[idx].name };
}
