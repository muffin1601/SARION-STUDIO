/**
 * `npx tsx src/cli/buildFromStory.ts <project-dir>` — the story-driven
 * alternative to `cli/build.ts`. Reads story.json (produced by cli/story.ts)
 * instead of re-deriving scenes from the raw transcript, adapts it to the
 * existing Scene[] shape via `story-engine/adapters/storyToScenes.ts`, runs
 * it through the SAME unmodified `resolveSceneAssets` used by build.ts, and
 * writes the SAME project.config.json the renderer already reads. No
 * renderer code changes — only which script produces the config file.
 */
import fs from "fs";
import path from "path";
import { storyToScenes } from "../story-engine/adapters/storyToScenes";
import { resolveSceneAssets } from "../engine/resolveSceneAssets";
import { createDefaultAssetEngine } from "../asset-engine/AssetEngine";
import type { ProjectConfig } from "../types";
import type { StoryDocument } from "../story-engine/types";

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
    console.error("Usage: npx tsx src/cli/buildFromStory.ts <project-dir>");
    process.exit(1);
  }

  const answers: WizardAnswers = JSON.parse(fs.readFileSync(path.join(projectDir, "wizard-answers.json"), "utf-8"));
  const storyPath = path.join(projectDir, "story.json");
  if (!fs.existsSync(storyPath)) {
    console.error(`story.json not found at ${storyPath} — run cli/story.ts first`);
    process.exit(1);
  }
  const story: StoryDocument = JSON.parse(fs.readFileSync(storyPath, "utf-8"));

  const studioRoot = path.resolve(__dirname, "..", "..");
  const assetEngine = createDefaultAssetEngine(studioRoot);
  assetEngine.reindex();

  let scenes = storyToScenes(story, answers.fps);
  scenes = resolveSceneAssets(scenes, assetEngine, answers.themeId);

  const sfxCues = scenes.map((scene) => ({
    atFrame: scene.startFrame,
    file: `sfx/${scene.role === "hook" || scene.role === "proof" ? "bass-hit" : "whoosh"}.mp3`,
    volume: 0.7,
  }));

  const config: ProjectConfig = {
    meta: {
      id: answers.projectId,
      name: answers.projectName,
      format: answers.format,
      aspectRatio: answers.aspectRatio,
      fps: answers.fps,
      resolution: answers.resolution,
      themeId: answers.themeId,
      motionPackId: answers.motionPackId,
      captionStyleId: answers.captionStyleId,
    },
    scenes,
    audio: {
      voiceoverFile: answers.voiceoverFile,
      musicFile: answers.musicFile,
      sfxCues,
    },
  };

  const outPath = path.join(projectDir, "project.config.json");
  fs.writeFileSync(outPath, JSON.stringify(config, null, 2));

  const last = scenes[scenes.length - 1];
  console.log(
    `Built ${scenes.length} story-driven scenes -> ${outPath} (${((last.startFrame + last.durationFrames) / answers.fps).toFixed(2)}s)`
  );
}

main();
