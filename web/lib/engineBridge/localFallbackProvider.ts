import fs from "fs";
import path from "path";
import { spawn } from "child_process";
import { projectPublicDir } from "./paths";
import type { GenerationModality } from "@engine/generation-engine/types";

/**
 * The ONE real, working provider execution in this repo — everything else under
 * `src/model-adapters/StubAdapters.ts` is an honest `not_configured` placeholder. This is NOT
 * an AI model: it deterministically synthesizes a short, real, playable local test asset via
 * the `ffmpeg` binary already on this machine's PATH (same `child_process.spawn` pattern
 * `analyze.ts`'s `runTranscribe` already uses for Whisper). It exists so Offline Mode, routing,
 * fallback, parallel generation, and Composition Engine asset consumption can all be verified
 * against a real file — never described to a user as AI-generated content.
 */
export interface LocalFallbackResult {
  publicPath: string;
  durationSeconds: number;
}

function runFfmpeg(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn("ffmpeg", args);
    let stderr = "";
    child.stderr.on("data", (d) => (stderr += d.toString()));
    child.on("error", reject); // ffmpeg not on PATH — a real, honest failure, not swallowed
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited with code ${code}: ${stderr.slice(-500)}`));
    });
  });
}

/** A deterministic, real ffmpeg-valid hex color derived from the request's seed — different
 * seeds visibly produce different-colored clips, which is what lets a live check confirm two
 * different requests actually produced two different real files. */
function colorForSeed(seed: number): string {
  const hue = seed % 360;
  const h = hue / 60;
  const x = 1 - Math.abs((h % 2) - 1);
  let [r, g, b] = h < 1 ? [1, x, 0] : h < 2 ? [x, 1, 0] : h < 3 ? [0, 1, x] : h < 4 ? [0, x, 1] : h < 5 ? [x, 0, 1] : [1, 0, x];
  const toHex = (v: number) => Math.round(v * 180 + 40).toString(16).padStart(2, "0"); // dark-ish, avoids pure white/black
  return `0x${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export async function generateLocalFallbackAsset(
  projectId: string,
  requestId: string,
  modality: GenerationModality,
  durationSeconds: number,
  seed: number,
  resolution: string,
  fps: number
): Promise<LocalFallbackResult> {
  const dir = path.join(projectPublicDir(projectId), "generated");
  fs.mkdirSync(dir, { recursive: true });

  const isAudio = modality === "voice" || modality === "music";
  const fileName = `${requestId}-local-fallback.${isAudio ? "wav" : "mp4"}`;
  const outPath = path.join(dir, fileName);
  const clampedDuration = Math.max(1, Math.min(durationSeconds, 30)); // real safety cap — never synthesize an unbounded clip

  if (isAudio) {
    // A short real tone, not silence, so the file is obviously non-empty/audible when checked.
    await runFfmpeg(["-y", "-f", "lavfi", "-i", `sine=frequency=220:duration=${clampedDuration}`, "-ar", "44100", "-ac", "1", outPath]);
  } else {
    const [w, h] = resolution.toLowerCase() === "1080p" ? [1080, 1920] : resolution.toLowerCase() === "4k" ? [2160, 3840] : [1080, 1920];
    await runFfmpeg([
      "-y",
      "-f",
      "lavfi",
      "-i",
      `color=c=${colorForSeed(seed)}:s=${w}x${h}:d=${clampedDuration}:r=${fps || 30}`,
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      outPath,
    ]);
  }

  return { publicPath: `projects/${projectId}/generated/${fileName}`, durationSeconds: clampedDuration };
}
