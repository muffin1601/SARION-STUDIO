import fs from "fs";
import path from "path";
import { renderStill, selectComposition } from "@remotion/renderer";
import { STUDIO_ROOT, projectDir } from "./paths";
import { getBundleLocation } from "./exportVideo";
import { buildProjectConfig, readProjectConfig } from "./buildConfig";
import type { ProjectConfig } from "@engine/types";
import type { StoryDocument } from "@engine/story-engine/types";

export interface ThumbnailCandidate {
  id: string;
  sceneId: string;
  reason: string;
  frame: number;
  file: string;
}

export interface ThumbnailMeta {
  candidates: ThumbnailCandidate[];
  selectedId: string | null;
  generatedAt: string;
}

function thumbnailDir(projectId: string): string {
  return path.join(projectDir(projectId), "thumbnails");
}

function metaPath(projectId: string): string {
  return path.join(thumbnailDir(projectId), "meta.json");
}

export function readThumbnailMeta(projectId: string): ThumbnailMeta | null {
  const file = metaPath(projectId);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

/** Picks the real candidate frames a thumbnail should be pulled from — the hook (first
 * impression), the highest-intensity beat (most visually dynamic moment), and the CTA (final
 * scene) when it differs from both. Every frame is a real scene from the real story, never a
 * placeholder — mirrors the same "no fabricated data" rule `producerAnalysis.ts` follows. */
function pickCandidateScenes(config: ProjectConfig, story: StoryDocument | null): Array<{ sceneId: string; reason: string }> {
  const picks: Array<{ sceneId: string; reason: string }> = [];
  const scenes = config.scenes;
  if (scenes.length === 0) return picks;

  const hook = scenes.find((s) => s.role === "hook") ?? scenes[0];
  picks.push({ sceneId: hook.id, reason: "Opening hook — the first frame a viewer sees in the feed." });

  if (story) {
    const mostIntense = [...story.beats].sort((a, b) => b.intensity - a.intensity)[0];
    if (mostIntense && mostIntense.id !== hook.id && scenes.some((s) => s.id === mostIntense.id)) {
      picks.push({ sceneId: mostIntense.id, reason: "Highest-intensity beat — the most visually dynamic moment in the cut." });
    }
  }

  const cta = scenes.find((s) => s.role === "cta");
  if (cta && !picks.some((p) => p.sceneId === cta.id)) {
    picks.push({ sceneId: cta.id, reason: "Closing scene — often the strongest brand/logo frame." });
  }

  return picks.slice(0, 3);
}

/** Generates real candidate thumbnail stills by rendering actual frames from the actual
 * composition via `@remotion/renderer`'s `renderStill` — the same bundle/composition
 * `runExportPipeline` uses for the full export, just capturing single frames instead of the
 * whole video. Never a mock image. */
export async function generateThumbnailCandidates(projectId: string): Promise<ThumbnailMeta> {
  let config = readProjectConfig(projectId);
  if (!config) config = buildProjectConfig(projectId);

  const storyPath = path.join(projectDir(projectId), "story.json");
  const story: StoryDocument | null = fs.existsSync(storyPath) ? JSON.parse(fs.readFileSync(storyPath, "utf-8")) : null;

  const picks = pickCandidateScenes(config, story);
  if (picks.length === 0) throw new Error("Project has no scenes to generate a thumbnail from");

  const serveUrl = await getBundleLocation();
  const transcriptPath = path.join(STUDIO_ROOT, "projects", projectId, "transcript.json");
  const transcriptWords = fs.existsSync(transcriptPath) ? JSON.parse(fs.readFileSync(transcriptPath, "utf-8")) : [];
  const inputProps = { config, transcriptWords };
  const composition = await selectComposition({ serveUrl, id: "dynamic", inputProps });

  const dir = thumbnailDir(projectId);
  fs.mkdirSync(dir, { recursive: true });

  const candidates: ThumbnailCandidate[] = [];
  for (let i = 0; i < picks.length; i++) {
    const scene = config.scenes.find((s) => s.id === picks[i].sceneId)!;
    // A few frames into the scene so its enter animation has settled — a bare frame 0 of a
    // scene often still shows the previous scene's exit transition mid-flight.
    const frame = Math.min(scene.startFrame + Math.round(config.meta.fps * 0.4), scene.startFrame + scene.durationFrames - 1);
    const file = `candidate-${i + 1}.png`;
    await renderStill({
      composition,
      serveUrl,
      frame,
      output: path.join(dir, file),
      inputProps,
      imageFormat: "png",
    });
    candidates.push({ id: `candidate-${i + 1}`, sceneId: scene.id, reason: picks[i].reason, frame, file });
  }

  const meta: ThumbnailMeta = { candidates, selectedId: null, generatedAt: new Date().toISOString() };
  fs.writeFileSync(metaPath(projectId), JSON.stringify(meta, null, 2));
  return meta;
}

export function selectThumbnailCandidate(projectId: string, candidateId: string): ThumbnailMeta {
  const meta = readThumbnailMeta(projectId);
  if (!meta) throw new Error("No thumbnail candidates have been generated yet");
  if (!meta.candidates.some((c) => c.id === candidateId)) throw new Error(`Unknown candidate "${candidateId}"`);
  meta.selectedId = candidateId;
  fs.writeFileSync(metaPath(projectId), JSON.stringify(meta, null, 2));
  return meta;
}
