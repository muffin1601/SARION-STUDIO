import { generateScenesFromTranscript } from "./generateScenesFromTranscript";
import type { AspectRatio, FrameRate, ProjectConfig, Resolution, TranscriptWord, VideoFormat } from "../types";

export interface BuildProjectConfigInput {
  projectId: string;
  projectName: string;
  format: VideoFormat;
  aspectRatio: AspectRatio;
  fps: FrameRate;
  resolution: Resolution;
  themeId: string;
  motionPackId: string;
  captionStyleId: string;
  voiceoverFile: string;
  musicFile?: string;
  transcriptWords: TranscriptWord[];
}

/**
 * The single entry point that turns "a project's wizard answers + a transcript"
 * into a renderable ProjectConfig. This is the function a future UI wizard calls
 * on Step 8 ("Scene Builder") — it never needs to touch React/Remotion code.
 */
export function buildProjectConfig(input: BuildProjectConfigInput): ProjectConfig {
  const scenes = generateScenesFromTranscript(input.transcriptWords, {
    fps: input.fps,
    motionPackId: input.motionPackId,
  });

  const sfxCues = scenes.map((scene) => ({
    atFrame: scene.startFrame,
    file: `sfx/${scene.role === "hook" || scene.role === "proof" ? "bass-hit" : "whoosh"}.mp3`,
    volume: 0.7,
  }));

  return {
    meta: {
      id: input.projectId,
      name: input.projectName,
      format: input.format,
      aspectRatio: input.aspectRatio,
      fps: input.fps,
      resolution: input.resolution,
      themeId: input.themeId,
      motionPackId: input.motionPackId,
      captionStyleId: input.captionStyleId,
    },
    scenes,
    audio: {
      voiceoverFile: input.voiceoverFile,
      musicFile: input.musicFile,
      sfxCues,
    },
  };
}
