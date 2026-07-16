import fs from "fs";
import path from "path";
import { projectDir } from "./paths";

/**
 * Append-only, per-project event log for the 25-video validation program — real events
 * only, timestamped as they actually happen. Never a fabricated/aggregated number; every
 * metric in the generated reports is derived by re-reading these lines.
 */
export type TelemetryEvent =
  | { type: "edit"; source: "inspector" | "timeline" | "copilot" | "undo" | "redo" | "producer-rollback"; action?: string; sceneId?: string; layerId?: string }
  | { type: "copilot_turn"; prompt: string; intent?: string; actionCount: number }
  | { type: "copilot_apply"; actionCount: number; failedActions: number }
  | { type: "render"; jobType: "export" | "analyze"; status: "completed" | "failed"; durationMs: number; sceneCount?: number; error?: string }
  | { type: "error"; context: string; message: string }
  | { type: "client"; action: string; [key: string]: unknown }
  | { type: "user_note"; content: string };

export type LoggedTelemetryEvent = TelemetryEvent & { ts: string };

function telemetryPath(projectId: string): string {
  return path.join(projectDir(projectId), "telemetry.jsonl");
}

/** Never throws — a logging failure must never interrupt a real edit/render. */
export function logEvent(projectId: string, event: TelemetryEvent): void {
  try {
    const line = JSON.stringify({ ts: new Date().toISOString(), ...event });
    fs.appendFileSync(telemetryPath(projectId), line + "\n");
  } catch {
    // Swallow — telemetry is observational, not load-bearing.
  }
}

export function readEvents(projectId: string): LoggedTelemetryEvent[] {
  const file = telemetryPath(projectId);
  if (!fs.existsSync(file)) return [];
  return fs
    .readFileSync(file, "utf-8")
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter((e): e is LoggedTelemetryEvent => e !== null);
}
