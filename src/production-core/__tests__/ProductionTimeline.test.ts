import { describe, it, expect } from "vitest";
import { buildTimeline, findResumePoint } from "../ProductionTimeline";
import type { JobLike, ProductionEvent } from "../types";

const job: JobLike = {
  id: "job-1",
  startedAt: "2026-01-01T00:00:00.000Z",
  status: "completed",
  stages: [
    { name: "plan", status: "completed", message: "ok" },
    { name: "generate", status: "failed", message: "not_configured" },
  ],
};

const events: ProductionEvent[] = [
  { name: "ShotPlanned", projectId: "p1", stageName: "plan", sourceEngine: "ShotPlanner", timestamp: "2026-01-01T00:00:05.000Z" },
];

describe("buildTimeline", () => {
  it("merges job stages and events into one chronologically sorted timeline", () => {
    const timeline = buildTimeline(job, events);
    expect(timeline).toHaveLength(3);
    expect(timeline.map((t) => t.stage)).toEqual(["plan", "generate", "plan"]);
    // Events use the real event timestamp (00:00:05), stages use job.startedAt (00:00:00) —
    // sorted output must put the earlier stage entries first.
    expect(timeline[0].timestamp <= timeline[2].timestamp).toBe(true);
  });
});

describe("findResumePoint", () => {
  it("returns the first non-completed stage", () => {
    const point = findResumePoint(job);
    expect(point).toEqual({ stageIndex: 1, stageName: "generate" });
  });

  it("returns null when every stage completed", () => {
    const allDone: JobLike = { ...job, stages: [{ name: "plan", status: "completed" }] };
    expect(findResumePoint(allDone)).toBeNull();
  });
});
