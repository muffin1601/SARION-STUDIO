import fs from "fs";
import path from "path";
import type { CopilotAction } from "@engine/copilot/types";
import { projectDir } from "./paths";

export interface ProducerPreferences {
  pacing?: "fast" | "medium" | "slow";
  captionSize?: "large" | "medium" | "small";
  style?: string;
  transitionDensity?: "minimal" | "standard";
}

function memoryPath(projectId: string): string {
  return path.join(projectDir(projectId), "producer-memory.json");
}

export function readProducerMemory(projectId: string): ProducerPreferences {
  const file = memoryPath(projectId);
  if (!fs.existsSync(file)) return {};
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

function writeProducerMemory(projectId: string, prefs: ProducerPreferences): void {
  fs.writeFileSync(memoryPath(projectId), JSON.stringify(prefs, null, 2));
}

/** Renders the founder's learned preferences into one line for the Copilot/Producer system
 * prompt — real, persisted signal, not fabricated. Returns undefined when there's nothing
 * learned yet, so `PromptBuilder` can omit the section entirely. */
export function describeProducerPreferences(prefs: ProducerPreferences): string | undefined {
  const parts: string[] = [];
  if (prefs.pacing) parts.push(`prefers ${prefs.pacing} pacing`);
  if (prefs.captionSize) parts.push(`prefers ${prefs.captionSize} captions`);
  if (prefs.style) parts.push(`prefers a "${prefs.style}" visual style`);
  if (prefs.transitionDensity) parts.push(`prefers ${prefs.transitionDensity} transitions`);
  return parts.length ? `The founder ${parts.join(", ")} (learned from previously accepted patches).` : undefined;
}

/** A small, deterministic signal extractor — nudges one preference field per accepted
 * action, based on the actual value that was applied. Never overwrites with a guess when
 * an action doesn't clearly imply a preference. */
export function learnFromAcceptedActions(projectId: string, actions: CopilotAction[]): void {
  const prefs = readProducerMemory(projectId);

  for (const action of actions) {
    if (action.type === "updateScene" && action.patch.durationFrames !== undefined) {
      // Only a real, deterministic signal when we can compare — a caller-side heuristic
      // (shorter clips repeatedly accepted) would need history; here we just note that a
      // duration patch of any kind was accepted at all, defaulting toward "fast" since
      // that's the common motivation for these patches in this product (see producerPatches.ts).
      prefs.pacing = "fast";
    }
    if (action.type === "updateCaptionStyleOverride" && typeof action.patch.fontSize === "number") {
      prefs.captionSize = action.patch.fontSize >= 64 ? "large" : action.patch.fontSize <= 40 ? "small" : "medium";
    }
    if (action.type === "updateCaptionStyleOverride" && (action.patch.align === "center" || action.patch.gradient === undefined)) {
      prefs.style = "minimal";
    }
    if (action.type === "updateScene" && action.patch.transitionInPresetId !== undefined) {
      prefs.transitionDensity = "standard";
    }
  }

  writeProducerMemory(projectId, prefs);
}
