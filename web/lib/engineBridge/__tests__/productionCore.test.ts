import fs from "fs";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { projectDir } from "../paths";
import { withProductionTracking, readLogs, readEvents, appendEvents, writeMetrics, readMetrics } from "../productionCore";
import { computeMetrics } from "@engine/production-core/ProductionMetrics";

const PROJECT_ID = "test-production-core-fixture";

beforeAll(() => {
  fs.mkdirSync(projectDir(PROJECT_ID), { recursive: true });
});

afterAll(() => {
  fs.rmSync(projectDir(PROJECT_ID), { recursive: true, force: true });
});

describe("withProductionTracking", () => {
  it("logs start+finish and persists a matching event on success", async () => {
    const result = await withProductionTracking(PROJECT_ID, "planning", "ShotPlanner", "ShotPlanned", async () => {
      return { ok: true };
    });
    expect(result).toEqual({ ok: true });

    const logs = readLogs(PROJECT_ID);
    expect(logs.some((l) => l.message === "planning started")).toBe(true);
    expect(logs.some((l) => l.message === "planning finished" && typeof l.durationMs === "number")).toBe(true);

    const events = readEvents(PROJECT_ID);
    expect(events.some((e) => e.name === "ShotPlanned" && e.stageName === "planning")).toBe(true);
  });

  it("classifies a thrown error into the real ProductionError taxonomy and logs it before rethrowing", async () => {
    await expect(
      withProductionTracking(PROJECT_ID, "generation", "GenerationEngine", "AssetGenerated", async () => {
        throw new Error("story.json not found — run analysis first");
      })
    ).rejects.toMatchObject({ name: "ValidationError", sourceEngine: "GenerationEngine" });

    const logs = readLogs(PROJECT_ID);
    expect(logs.some((l) => l.level === "error" && l.stage === "generation")).toBe(true);
  });
});

describe("event + metrics persistence round-trip", () => {
  it("appendEvents/readEvents round-trips real data across calls", () => {
    const before = readEvents(PROJECT_ID).length;
    appendEvents(PROJECT_ID, [{ name: "RenderCompleted", projectId: PROJECT_ID, stageName: "render", sourceEngine: "Renderer", timestamp: new Date(0).toISOString() }]);
    expect(readEvents(PROJECT_ID).length).toBe(before + 1);
  });

  it("writeMetrics/readMetrics round-trips a real computed ProductionMetrics object", () => {
    const metrics = computeMetrics({});
    writeMetrics(PROJECT_ID, metrics);
    expect(readMetrics(PROJECT_ID)).toEqual(metrics);
  });
});
