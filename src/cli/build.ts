/**
 * CLI: reads projects/<id>/transcript.json + wizard-answers.json, calls the
 * engine, and writes projects/<id>/project.config.json. This is the function
 * a future wizard UI's "Generate" button would call server-side instead of
 * a human hand-writing scene JSON.
 *
 * Usage:
 *   npx tsx src/cli/build.ts <project-dir>
 *
 * Expects <project-dir>/wizard-answers.json and <project-dir>/transcript.json
 * to already exist (the latter produced by transcribe.py).
 */
import fs from "fs";
import path from "path";
import { buildProjectConfig } from "../engine/buildProjectConfig";
import { resolveSceneAssets } from "../engine/resolveSceneAssets";
import { createDefaultAssetEngine } from "../asset-engine/AssetEngine";
import type { TranscriptWord } from "../types";

interface WizardAnswers {
  projectId: string;
  projectName: string;
  format: "short" | "long";
  aspectRatio: "9:16" | "16:9" | "1:1";
  fps: 24 | 30 | 60;
  resolution: "1080p" | "1440p" | "4K";
  themeId: string;
  motionPackId: string;
  captionStyleId: string;
  voiceoverFile: string;
  musicFile?: string;
}

function main() {
  const projectDir = process.argv[2];
  if (!projectDir) {
    console.error("Usage: npx tsx src/cli/build.ts <project-dir>");
    process.exit(1);
  }

  const answersPath = path.join(projectDir, "wizard-answers.json");
  const transcriptPath = path.join(projectDir, "transcript.json");
  const outPath = path.join(projectDir, "project.config.json");

  const answers: WizardAnswers = JSON.parse(fs.readFileSync(answersPath, "utf-8"));
  const transcriptWords: TranscriptWord[] = JSON.parse(fs.readFileSync(transcriptPath, "utf-8"));

  const config = buildProjectConfig({ ...answers, transcriptWords });

  const studioRoot = path.resolve(__dirname, "..", "..");
  const assetEngine = createDefaultAssetEngine(studioRoot);
  assetEngine.reindex();
  config.scenes = resolveSceneAssets(config.scenes, assetEngine, config.meta.themeId);

  fs.writeFileSync(outPath, JSON.stringify(config, null, 2));
  console.log(
    `Built ${config.scenes.length} scenes -> ${outPath} (${(
      (config.scenes.at(-1)!.startFrame + config.scenes.at(-1)!.durationFrames) /
      config.meta.fps
    ).toFixed(2)}s)`
  );
}

main();
