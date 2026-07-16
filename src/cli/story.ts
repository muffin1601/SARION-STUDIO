/**
 * `npx tsx src/cli/story.ts <project-dir>` — runs the Story Engine over a
 * project's transcript and writes story.json. This is the "think like a
 * professional YouTube editor" step: Acts/Beats/emotion/pacing/retention/
 * visual suggestions, upstream of (and richer than) the Phase-1 scene JSON.
 *
 * Expects <project-dir>/wizard-answers.json and <project-dir>/transcript.json
 * to already exist (same inputs build.ts uses).
 */
import fs from "fs";
import path from "path";
import { buildStory } from "../story-engine/StoryEngine";
import { createDefaultAssetEngine } from "../asset-engine/AssetEngine";
import type { Platform, StoryEngineInput } from "../story-engine/types";
import type { TranscriptWord } from "../types";

interface WizardAnswers {
  projectId: string;
  projectName: string;
  format: "short" | "long";
  themeId: string;
  motionPackId: string;
  captionStyleId: string;
}

const FORMAT_TO_PLATFORM: Record<WizardAnswers["format"], Platform> = {
  short: "shorts",
  long: "long",
};

function main() {
  const projectDir = process.argv[2];
  if (!projectDir) {
    console.error("Usage: npx tsx src/cli/story.ts <project-dir>");
    process.exit(1);
  }

  const answers: WizardAnswers = JSON.parse(fs.readFileSync(path.join(projectDir, "wizard-answers.json"), "utf-8"));
  const transcriptWords: TranscriptWord[] = JSON.parse(fs.readFileSync(path.join(projectDir, "transcript.json"), "utf-8"));

  const studioRoot = path.resolve(__dirname, "..", "..");
  const assetEngine = createDefaultAssetEngine(studioRoot);
  assetEngine.reindex();

  const input: StoryEngineInput = {
    transcriptWords,
    themeId: answers.themeId,
    motionPackId: answers.motionPackId,
    platform: FORMAT_TO_PLATFORM[answers.format] ?? "shorts",
    brandName: answers.projectName,
  };

  const story = buildStory(input, assetEngine);

  const outPath = path.join(projectDir, "story.json");
  fs.writeFileSync(outPath, JSON.stringify(story, null, 2));

  console.log(`Story Engine: ${story.acts.length} acts, ${story.beats.length} beats -> ${outPath}`);
  console.log(`  Acts:  ${story.acts.map((a) => a.name).join(" -> ")}`);
  console.log(`  Beats: ${story.beats.map((b) => `${b.purpose}(${b.pace})`).join(" -> ")}`);
  const totalInterrupts = story.beats.reduce((n, b) => n + b.patternInterrupts.length, 0);
  console.log(`  Pattern interrupts planned: ${totalInterrupts}`);
  console.log(`  Scene template: ${story.meta.sceneTemplateId}`);
}

main();
