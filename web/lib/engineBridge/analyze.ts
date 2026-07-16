import fs from "fs";
import path from "path";
import { spawn } from "child_process";
import { STUDIO_ROOT, projectPublicDir } from "./paths";
import { getWizardAnswers, storyPath, directionPath, scriptPath, transcriptPath, readScript } from "./projects";
import { updateStage } from "./jobs";
import { logEvent } from "./telemetry";
import type { Job } from "./types";

// Real engine imports — the exact, unmodified public APIs from Phases 2/3/5.
import { createDefaultAssetEngine } from "@engine/asset-engine/AssetEngine";
import { buildStory } from "@engine/story-engine/StoryEngine";
import type { StoryEngineInput, Platform as StoryPlatform } from "@engine/story-engine/types";
import { direct } from "@engine/director/DirectorEngine";
import type { DirectorBeatInput, DirectorInput, Platform as DirectorPlatform } from "@engine/director/types";
import type { TranscriptWord } from "@engine/types";

const FORMAT_TO_STORY_PLATFORM: Record<string, StoryPlatform> = {
  shorts: "shorts",
  tiktok: "tiktok",
  instagram: "instagram",
  long: "long",
};

function runTranscribe(audioPath: string, outPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const scriptPath = path.join(STUDIO_ROOT, "src", "cli", "transcribe.py");
    const child = spawn("python", [scriptPath, audioPath, outPath], { cwd: STUDIO_ROOT });
    let stderr = "";
    child.stderr.on("data", (d) => (stderr += d.toString()));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0 && fs.existsSync(outPath)) resolve();
      else reject(new Error(`transcribe.py exited with code ${code}: ${stderr.slice(-800)}`));
    });
  });
}

/**
 * The real "Step 4: Analysis" pipeline — Whisper -> Story Engine -> Asset
 * Engine -> AI Director, in that order, with progress reported per stage via
 * the job store. Every call here is the exact, unmodified function the CLI
 * scripts (cli/story.ts, cli/direct.ts) already call — this is not a
 * reimplementation, it's the same engines invoked from a web request instead
 * of a terminal.
 */
export async function runAnalyzePipeline(job: Job): Promise<void> {
  const { projectId } = job;
  const answers = getWizardAnswers(projectId);
  if (!answers) throw new Error(`Project "${projectId}" not found`);
  const pipelineStart = Date.now();

  try {
    // Stage 1: Whisper transcription
    updateStage(job.id, "transcribe", { status: "running" });
    const transcriptFile = transcriptPath(projectId);
    if (!fs.existsSync(transcriptFile)) {
      if (!answers.voiceoverFile) {
        throw new Error("No voiceover uploaded yet — upload audio in Step 3 before running analysis.");
      }
      const audioAbsPath = path.join(STUDIO_ROOT, "public", answers.voiceoverFile);
      await runTranscribe(audioAbsPath, transcriptFile);
    }
    const transcriptWords: TranscriptWord[] = JSON.parse(fs.readFileSync(transcriptFile, "utf-8"));

    // The pasted script and the actual narration can diverge — re-recordings, ad-libs, a
    // script edited after recording. Analysis always proceeds on the real transcribed audio
    // (that's the only source of truth for timing/beats), but a creator should know when the
    // two have drifted apart rather than silently finding out later.
    const pastedScript = readScript(projectId);
    const pastedWordCount = pastedScript ? pastedScript.trim().split(/\s+/).filter(Boolean).length : 0;
    const transcribedWordCount = transcriptWords.length;
    let mismatchMessage: string | undefined;
    if (pastedWordCount > 0) {
      const delta = Math.abs(transcribedWordCount - pastedWordCount) / pastedWordCount;
      if (delta > 0.35) {
        mismatchMessage = `Your narration (${transcribedWordCount} words) differs a lot from your pasted script (${pastedWordCount} words) — the video is built from what's actually said, not the script text.`;
      }
    }
    updateStage(job.id, "transcribe", { status: "completed", message: mismatchMessage });

    // Stage 2: Asset Engine — reindex so the Story/Director engines see any newly added assets
    updateStage(job.id, "assets", { status: "running" });
    const assetEngine = createDefaultAssetEngine(STUDIO_ROOT);
    assetEngine.reindex();
    updateStage(job.id, "assets", { status: "completed" });

    // Stage 3: Story Engine
    updateStage(job.id, "story", { status: "running" });
    const storyInput: StoryEngineInput = {
      transcriptWords,
      themeId: answers.themeId,
      motionPackId: answers.motionPackId,
      platform: FORMAT_TO_STORY_PLATFORM[answers.platform] ?? "shorts",
      brandName: answers.projectName,
    };
    const story = buildStory(storyInput, assetEngine);
    fs.writeFileSync(storyPath(projectId), JSON.stringify(story, null, 2));
    updateStage(job.id, "story", { status: "completed", message: `${story.beats.length} beats planned` });

    // Stage 4: AI Director
    updateStage(job.id, "director", { status: "running" });
    const directorBeats: DirectorBeatInput[] = story.beats.map((beat) => ({
      id: beat.id,
      purpose: beat.purpose,
      start: beat.start,
      end: beat.end,
      dominantEmotion: beat.dominantEmotion,
      intensity: beat.intensity,
      pace: beat.pace,
      headline: beat.headline,
      hookType: beat.hook?.type,
      cameraType: beat.camera.type,
      cameraSpeed: beat.camera.speed,
      animationPresetId: beat.motion.animationPresetId,
      motionIntensity: beat.motion.intensity,
      suggestedAssetNames: beat.suggestedAssets.map((a) => a.assetName),
      patternInterruptCount: beat.patternInterrupts.length,
    }));

    const directorInput: DirectorInput = {
      beats: directorBeats,
      themeId: answers.themeId,
      motionPackId: answers.motionPackId,
      platform: (FORMAT_TO_STORY_PLATFORM[answers.platform] ?? "shorts") as DirectorPlatform,
      goal: "retention",
      directorModeId: answers.directorModeId as DirectorInput["directorModeId"],
      brand: {
        name: answers.projectName,
        primaryColor: "#3EA6FF",
        accentColor: "#00E5FF",
        fontHeading: "Poppins",
        fontBody: "Inter",
        logoAssetName: answers.projectName,
        allowedMotionFeels: ["tech", "glow"],
      },
    };
    const direction = direct(directorInput, answers.fps);
    fs.writeFileSync(directionPath(projectId), JSON.stringify(direction, null, 2));
    updateStage(job.id, "director", {
      status: "completed",
      message: `Overall score ${direction.scores.overall}/100 — gate ${direction.qualityGate.passed ? "passed" : "blocked"}`,
    });

    logEvent(projectId, { type: "render", jobType: "analyze", status: "completed", durationMs: Date.now() - pipelineStart, sceneCount: story.beats.length });
  } catch (err) {
    const stillRunning = job.stages.find((s) => s.status === "running");
    if (stillRunning) updateStage(job.id, stillRunning.name, { status: "failed", message: (err as Error).message });
    logEvent(projectId, { type: "render", jobType: "analyze", status: "failed", durationMs: Date.now() - pipelineStart, error: (err as Error).message });
    throw err;
  }
}
