import fs from "fs";
import path from "path";
import { STUDIO_ROOT } from "./paths";
import type { Job, JobStage, JobStageStatus } from "./types";

/**
 * File-backed job store — one JSON file per job under `<STUDIO_ROOT>/.jobs/`.
 *
 * This used to be a plain in-memory `Map`, on the assumption that `next dev`/
 * `next start` run as one long-lived Node process. In practice, Next.js's dev
 * server compiles each API route as its own on-demand bundle the first time
 * it's hit — when a route neither the analyze POST nor the status GET has
 * been compiled together shares a module dependency like this one, they can
 * each end up with their OWN copy of the module (and its `Map`), so a job
 * created by one route is invisible to the other — exactly the "Job not
 * found" 404 this file exists to fix. A file on disk has no such ambiguity:
 * whichever bundle reads it sees the same real state.
 */
const JOBS_DIR = path.join(STUDIO_ROOT, ".jobs");

function jobPath(id: string): string {
  return path.join(JOBS_DIR, `${id}.json`);
}

function writeJob(job: Job): void {
  fs.mkdirSync(JOBS_DIR, { recursive: true });
  fs.writeFileSync(jobPath(job.id), JSON.stringify(job, null, 2));
}

function newId(): string {
  return `job_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createJob(projectId: string, type: Job["type"], stageNames: string[]): Job {
  const job: Job = {
    id: newId(),
    projectId,
    type,
    stages: stageNames.map((name) => ({ name, status: "queued" as JobStageStatus })),
    status: "queued",
    startedAt: new Date().toISOString(),
  };
  writeJob(job);
  return job;
}

export function getJob(id: string): Job | undefined {
  const file = jobPath(id);
  if (!fs.existsSync(file)) return undefined;
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

export function updateStage(jobId: string, stageName: string, patch: Partial<JobStage>): void {
  const job = getJob(jobId);
  if (!job) return;
  const stage = job.stages.find((s) => s.name === stageName);
  if (stage) Object.assign(stage, patch);

  if (job.stages.some((s) => s.status === "running")) job.status = "running";
  else if (job.stages.some((s) => s.status === "failed")) job.status = "failed";
  else if (job.stages.every((s) => s.status === "completed")) job.status = "completed";

  writeJob(job);
}

export function completeJob(jobId: string, result?: unknown): void {
  const job = getJob(jobId);
  if (!job) return;
  job.status = "completed";
  job.completedAt = new Date().toISOString();
  job.result = result;
  writeJob(job);
}

/** Real scan of the file-backed job store for one project's jobs, newest first — used by the
 * Phase 4.5 debug dashboard's Pipeline Status/Timeline tabs. Jobs aren't indexed by project
 * (each is just `.jobs/<id>.json`), so this reads every job file and filters — fine at the
 * scale a single studio's `.jobs/` directory actually reaches. */
export function listJobsForProject(projectId: string): Job[] {
  if (!fs.existsSync(JOBS_DIR)) return [];
  const jobs = fs
    .readdirSync(JOBS_DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(fs.readFileSync(path.join(JOBS_DIR, f), "utf-8")) as Job)
    .filter((j) => j.projectId === projectId);
  return jobs.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

export function failJob(jobId: string, error: string): void {
  const job = getJob(jobId);
  if (!job) return;
  job.status = "failed";
  job.completedAt = new Date().toISOString();
  job.error = error;
  const runningStage = job.stages.find((s) => s.status === "running");
  if (runningStage) runningStage.status = "failed";
  writeJob(job);
}
