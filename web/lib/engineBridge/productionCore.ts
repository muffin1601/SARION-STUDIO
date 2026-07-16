import fs from "fs";
import { productionLogsPath, productionEventsPath, productionMetricsPath } from "./projects";
import { projectDir } from "./paths";
import { ProductionEventBus } from "@engine/production-core/ProductionEventBus";
import { logStart, logFinish, logError } from "@engine/production-core/ProductionLogger";
import { classifyThrownError } from "@engine/production-core/ProductionError";
import type { ProductionEvent, ProductionEventName, ProductionLogEntry, ProductionMetrics } from "@engine/production-core/types";

export function appendLog(projectId: string, entry: ProductionLogEntry): void {
  fs.mkdirSync(projectDir(projectId), { recursive: true });
  fs.appendFileSync(productionLogsPath(projectId), JSON.stringify(entry) + "\n");
}

export function readLogs(projectId: string): ProductionLogEntry[] {
  const file = productionLogsPath(projectId);
  if (!fs.existsSync(file)) return [];
  return fs
    .readFileSync(file, "utf-8")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

export function appendEvents(projectId: string, events: ProductionEvent[]): void {
  if (events.length === 0) return;
  const existing = readEvents(projectId);
  fs.writeFileSync(productionEventsPath(projectId), JSON.stringify([...existing, ...events], null, 2));
}

export function readEvents(projectId: string): ProductionEvent[] {
  const file = productionEventsPath(projectId);
  if (!fs.existsSync(file)) return [];
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

export function writeMetrics(projectId: string, metrics: ProductionMetrics): void {
  fs.writeFileSync(productionMetricsPath(projectId), JSON.stringify(metrics, null, 2));
}

export function readMetrics(projectId: string): ProductionMetrics | null {
  const file = productionMetricsPath(projectId);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

/**
 * The real integration seam every wrapped entry point calls through — times the real,
 * unmodified function, logs start/finish, emits the matching event, and on failure classifies
 * the thrown error into the real `ProductionError` taxonomy before rethrowing (so existing
 * route-level `errorResponse()` handling sees a normal `Error` with a real `.message`, byte-
 * compatible with every route written before this phase).
 */
export async function withProductionTracking<T>(
  projectId: string,
  stageName: string,
  sourceEngine: string,
  eventName: ProductionEventName,
  fn: () => Promise<T>
): Promise<T> {
  const start = Date.now();
  appendLog(projectId, logStart(projectId, stageName, sourceEngine));

  try {
    const result = await fn();
    const durationMs = Date.now() - start;
    appendLog(projectId, logFinish(projectId, stageName, sourceEngine, durationMs));

    const bus = new ProductionEventBus();
    bus.emit(eventName, projectId, stageName, sourceEngine, { durationMs });
    appendEvents(projectId, bus.drain());

    return result;
  } catch (err) {
    const durationMs = Date.now() - start;
    const classified = classifyThrownError(err, sourceEngine);
    appendLog(projectId, logError(projectId, stageName, sourceEngine, classified.message, durationMs));
    throw classified;
  }
}
