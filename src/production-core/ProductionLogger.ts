import type { ProductionLogEntry, LogLevel } from "./types";

export interface BuildLogEntryInput {
  projectId: string;
  stage: string;
  sourceEngine: string;
  level: LogLevel;
  message: string;
  durationMs?: number;
  warnings?: string[];
  errors?: string[];
  retryCount?: number;
  providerUsed?: string;
  cacheHit?: boolean;
  memoryUsageMb?: number;
}

/** Pure formatting only — file persistence (JSONL append) is the engineBridge wrapper's job,
 * keeping this module fs-free like every other engine in `src/`. */
export function buildLogEntry(input: BuildLogEntryInput): ProductionLogEntry {
  return { timestamp: new Date().toISOString(), ...input };
}

export function logStart(projectId: string, stage: string, sourceEngine: string): ProductionLogEntry {
  return buildLogEntry({ projectId, stage, sourceEngine, level: "info", message: `${stage} started` });
}

export function logFinish(projectId: string, stage: string, sourceEngine: string, durationMs: number, warnings: string[] = []): ProductionLogEntry {
  return buildLogEntry({
    projectId,
    stage,
    sourceEngine,
    level: warnings.length > 0 ? "warn" : "info",
    message: `${stage} finished`,
    durationMs,
    warnings,
  });
}

export function logError(projectId: string, stage: string, sourceEngine: string, error: string, durationMs?: number): ProductionLogEntry {
  return buildLogEntry({ projectId, stage, sourceEngine, level: "error", message: `${stage} failed`, errors: [error], durationMs });
}
