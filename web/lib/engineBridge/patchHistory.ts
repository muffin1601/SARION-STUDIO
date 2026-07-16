import fs from "fs";
import path from "path";
import type { ProjectConfig } from "@engine/types";
import type { CopilotAction } from "@engine/copilot/types";
import { projectDir } from "./paths";

export interface PatchHistoryEntry {
  id: string;
  timestamp: string;
  description: string;
  actionTypes: string[];
  configBefore: ProjectConfig;
  configAfter: ProjectConfig;
  rendered: boolean;
}

function historyPath(projectId: string): string {
  return path.join(projectDir(projectId), "patch-history.json");
}

export function readPatchHistory(projectId: string): PatchHistoryEntry[] {
  const file = historyPath(projectId);
  if (!fs.existsSync(file)) return [];
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

function writePatchHistory(projectId: string, entries: PatchHistoryEntry[]): void {
  fs.writeFileSync(historyPath(projectId), JSON.stringify(entries, null, 2));
}

/** Records a full before/after config snapshot — same "keep the whole snapshot,
 * not a diff" approach `editorStore`'s session undo/redo already uses. This is an
 * additional, longer-lived (persisted) view onto the same write path, not a
 * replacement for it. */
export function recordPatchHistory(
  projectId: string,
  params: { description: string; actions: CopilotAction[]; configBefore: ProjectConfig; configAfter: ProjectConfig }
): PatchHistoryEntry {
  const entries = readPatchHistory(projectId);
  const entry: PatchHistoryEntry = {
    id: `patch-${Date.now()}-${Math.round(Math.random() * 1e6)}`,
    timestamp: new Date().toISOString(),
    description: params.description,
    actionTypes: [...new Set(params.actions.map((a) => a.type))],
    configBefore: params.configBefore,
    configAfter: params.configAfter,
    rendered: false,
  };
  writePatchHistory(projectId, [...entries, entry]);
  return entry;
}

/** Flips the most recent history entry's `rendered` flag — called once from
 * `runExportPipeline`'s success path, so a completed render is reflected in the
 * timeline without the render pipeline knowing anything about patch history. */
export function markLatestPatchRendered(projectId: string): void {
  const entries = readPatchHistory(projectId);
  if (entries.length === 0) return;
  entries[entries.length - 1].rendered = true;
  writePatchHistory(projectId, entries);
}

/** Returns the `configBefore` snapshot for a given entry so a Rollback action can
 * restore it via the existing `writeProjectConfig` path — the same mechanism the
 * undo/redo keyboard shortcut already uses, just sourced from a persisted record. */
export function getRollbackConfig(projectId: string, entryId: string): ProjectConfig | null {
  const entries = readPatchHistory(projectId);
  const entry = entries.find((e) => e.id === entryId);
  return entry ? entry.configBefore : null;
}
