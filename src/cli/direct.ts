/**
 * `npx tsx src/cli/direct.ts <project-dir>` — runs the AI Director over a
 * project's story.json (Phase 3 output, unmodified) and writes direction.json.
 * This is the "professional creative director reviewing every video before
 * export" step: quality scoring, critique, and up to 3 automatic revision
 * passes, on top of what the Story Engine already planned.
 *
 * Expects <project-dir>/wizard-answers.json and <project-dir>/story.json to
 * already exist (the latter produced by cli/story.ts).
 */
import fs from "fs";
import path from "path";
import { direct } from "../director/DirectorEngine";
import type { BrandProfile, DirectorBeatInput, DirectorInput, Platform, VideoGoal } from "../director/types";
import type { StoryDocument } from "../story-engine/types";

interface WizardAnswers {
  projectId: string;
  projectName: string;
  format: "short" | "long";
  themeId: string;
  motionPackId: string;
  fps: 24 | 30 | 60;
}

const FORMAT_TO_PLATFORM: Record<WizardAnswers["format"], Platform> = { short: "shorts", long: "long" };

function toDirectorBeatInput(beat: StoryDocument["beats"][number]): DirectorBeatInput {
  return {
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
  };
}

function main() {
  const projectDir = process.argv[2];
  if (!projectDir) {
    console.error("Usage: npx tsx src/cli/direct.ts <project-dir>");
    process.exit(1);
  }

  const answers: WizardAnswers = JSON.parse(fs.readFileSync(path.join(projectDir, "wizard-answers.json"), "utf-8"));
  const storyPath = path.join(projectDir, "story.json");
  if (!fs.existsSync(storyPath)) {
    console.error(`story.json not found at ${storyPath} — run cli/story.ts first`);
    process.exit(1);
  }
  const story: StoryDocument = JSON.parse(fs.readFileSync(storyPath, "utf-8"));

  const brand: BrandProfile = {
    name: answers.projectName,
    primaryColor: "#3EA6FF",
    accentColor: "#00E5FF",
    fontHeading: "Poppins",
    fontBody: "Inter",
    logoAssetName: "SARION",
    allowedMotionFeels: ["tech", "glow"],
  };

  const input: DirectorInput = {
    beats: story.beats.map(toDirectorBeatInput),
    themeId: answers.themeId,
    motionPackId: answers.motionPackId,
    platform: FORMAT_TO_PLATFORM[answers.format] ?? "shorts",
    brand,
    goal: "retention",
  };

  const direction = direct(input, answers.fps);

  const outPath = path.join(projectDir, "direction.json");
  fs.writeFileSync(outPath, JSON.stringify(direction, null, 2));

  console.log(`AI Director: mode=${direction.meta.directorModeId} revisions=${direction.meta.revisionCount} -> ${outPath}`);
  console.log(`  Scores: overall=${direction.scores.overall} hook=${direction.scores.hook} retention=${direction.scores.retention} visual=${direction.scores.visualQuality} brand=${direction.scores.brandConsistency}`);
  console.log(`  Quality gate: ${direction.qualityGate.passed ? "PASSED" : "BLOCKED"}`);
  if (!direction.qualityGate.passed) {
    for (const reason of direction.qualityGate.blockingReasons) console.log(`    - ${reason}`);
  }
  console.log(`  Critique findings: ${direction.critique.length}`);
  for (const finding of direction.critique) {
    console.log(`    [${finding.severity}] ${finding.category}${finding.beatId ? ` (${finding.beatId})` : ""}: ${finding.message}`);
  }
}

main();
