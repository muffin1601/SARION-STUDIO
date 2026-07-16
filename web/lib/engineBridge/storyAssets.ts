import fs from "fs";
import { storyPath } from "./projects";
import type { StoryDocument, VisualSuggestion } from "@engine/story-engine/types";

function readStory(projectId: string): StoryDocument {
  const file = storyPath(projectId);
  if (!fs.existsSync(file)) throw new Error("story.json not found — run analysis first");
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

function writeStory(projectId: string, story: StoryDocument): void {
  fs.writeFileSync(storyPath(projectId), JSON.stringify(story, null, 2));
}

/** Overwrites one beat's suggested-asset slot (by role) with a real asset the user picked
 * from `AssetEngine.searchAssets` — the wizard's Step 5 "Change" action. Writes back to
 * story.json; the actual scene layers only get resolved from this at Build time
 * (`resolveSceneAssets`), so changing it here is real and takes effect on the next Build. */
export function updateSuggestedAsset(
  projectId: string,
  beatId: string,
  role: VisualSuggestion["role"],
  replacement: Pick<VisualSuggestion, "assetType" | "assetName">
): StoryDocument {
  const story = readStory(projectId);
  const beat = story.beats.find((b) => b.id === beatId);
  if (!beat) throw new Error(`Beat "${beatId}" not found`);

  const idx = beat.suggestedAssets.findIndex((a) => a.role === role);
  const next: VisualSuggestion = { role, assetType: replacement.assetType, assetName: replacement.assetName };
  if (idx === -1) {
    beat.suggestedAssets.push(next);
  } else {
    beat.suggestedAssets[idx] = next;
  }

  writeStory(projectId, story);
  return story;
}
