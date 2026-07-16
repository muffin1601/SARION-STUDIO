import fs from "fs";
import path from "path";
import { projectDir } from "./paths";
import { storyPath } from "./projects";
import { getSettings } from "./settings";
import { generateAssetChecklistDraft, type AssetPlannerBeatInput } from "@engine/copilot/AssetPlanner";
import type { AssetChecklist, ChecklistItem, ChecklistItemStatus, ChecklistStatusMap } from "@engine/asset-engine/AssetChecklist";
import { isBlocking } from "@engine/asset-engine/AssetChecklist";
import type { StoryDocument } from "@engine/story-engine/types";

function checklistPath(projectId: string): string {
  return path.join(projectDir(projectId), "asset-checklist.json");
}

function statusPath(projectId: string): string {
  return path.join(projectDir(projectId), "asset-checklist-status.json");
}

export function readAssetChecklist(projectId: string): AssetChecklist | null {
  const file = checklistPath(projectId);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

function writeAssetChecklist(projectId: string, checklist: AssetChecklist): void {
  fs.writeFileSync(checklistPath(projectId), JSON.stringify(checklist, null, 2));
}

export function readChecklistStatus(projectId: string): ChecklistStatusMap {
  const file = statusPath(projectId);
  if (!fs.existsSync(file)) return {};
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

function writeChecklistStatus(projectId: string, status: ChecklistStatusMap): void {
  fs.writeFileSync(statusPath(projectId), JSON.stringify(status, null, 2));
}

/** Generates (or regenerates) the full asset checklist from the project's real story beats via
 * Gemini. Regenerating overwrites `asset-checklist.json` but leaves `asset-checklist-status.json`
 * untouched — status is merged against item ids at read time in `getChecklistWithStatus`, so a
 * user's uploads/skips from a prior generation survive as long as the same item ids reappear;
 * items that no longer exist are simply orphaned (harmless, never read). */
export async function generateAssetChecklistForProject(projectId: string): Promise<AssetChecklist> {
  const storyFile = storyPath(projectId);
  if (!fs.existsSync(storyFile)) throw new Error("No story found for this project yet — run analysis first");
  const story: StoryDocument = JSON.parse(fs.readFileSync(storyFile, "utf-8"));

  const beatInputs: AssetPlannerBeatInput[] = story.beats.map((beat, i) => ({
    beatId: beat.id,
    sceneIndex: i + 1,
    headline: beat.headline,
    purpose: beat.purpose,
    dominantEmotion: beat.dominantEmotion,
    cameraType: beat.camera.type,
    motionIntensity: beat.motion.intensity,
    pace: beat.pace,
    start: beat.start,
    end: beat.end,
    existingSuggestedAssets: beat.suggestedAssets.map((a) => a.assetName),
  }));

  const settings = getSettings();
  const apiKey = process.env.GEMINI_API_KEY;

  const draft = await generateAssetChecklistDraft(
    { beats: beatInputs, platform: story.meta.platform },
    { model: settings.copilotModel, temperature: settings.copilotTemperature, maxOutputTokens: settings.copilotMaxTokens },
    apiKey
  );

  const sceneIndexByBeatId = new Map(beatInputs.map((b) => [b.beatId, b.sceneIndex]));
  const itemCountByBeatId = new Map<string, number>();

  const items: ChecklistItem[] = draft.items.map((raw) => {
    const n = (itemCountByBeatId.get(raw.beatId) ?? 0) + 1;
    itemCountByBeatId.set(raw.beatId, n);
    return {
      ...raw,
      id: `${raw.beatId}-${raw.category}-${n}`,
      sceneIndex: sceneIndexByBeatId.get(raw.beatId) ?? 0,
    };
  });

  const checklist: AssetChecklist = { generatedAt: new Date().toISOString(), items };
  writeAssetChecklist(projectId, checklist);
  return checklist;
}

export function updateChecklistItemStatus(projectId: string, itemId: string, patch: Partial<ChecklistItemStatus>): ChecklistStatusMap {
  const status = readChecklistStatus(projectId);
  const existing = status[itemId];
  status[itemId] = {
    status: patch.status ?? existing?.status ?? "missing",
    uploadedAssetRef: patch.uploadedAssetRef ?? existing?.uploadedAssetRef,
    validation: patch.validation ?? existing?.validation,
    updatedAt: new Date().toISOString(),
  };
  writeChecklistStatus(projectId, status);
  return status;
}

export function skipChecklistItem(projectId: string, itemId: string): ChecklistStatusMap {
  return updateChecklistItemStatus(projectId, itemId, { status: "skipped" });
}

export function unskipChecklistItem(projectId: string, itemId: string): ChecklistStatusMap {
  const status = readChecklistStatus(projectId);
  delete status[itemId];
  writeChecklistStatus(projectId, status);
  return status;
}

export interface ChecklistWithStatus {
  checklist: AssetChecklist | null;
  status: ChecklistStatusMap;
  missingRequired: ChecklistItem[];
}

export function getChecklistWithStatus(projectId: string): ChecklistWithStatus {
  const checklist = readAssetChecklist(projectId);
  const status = readChecklistStatus(projectId);
  const missingRequired = checklist ? checklist.items.filter((item) => isBlocking(item, status)) : [];
  return { checklist, status, missingRequired };
}
