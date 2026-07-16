import fs from "fs";
import path from "path";
import { storyPath, readScript, transcriptPath } from "./projects";
import { projectDir } from "./paths";
import { readProjectConfig } from "./buildConfig";
import { getSettings } from "./settings";
import { generateSeoDraft, type SeoDraft } from "@engine/copilot/SeoWriter";
import type { StoryDocument } from "@engine/story-engine/types";

export interface SeoMeta {
  draft: SeoDraft;
  selectedTitleIndex: number;
  generatedAt: string;
}

function metaPath(projectId: string): string {
  return path.join(projectDir(projectId), "seo.json");
}

export function readSeoMeta(projectId: string): SeoMeta | null {
  const file = metaPath(projectId);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

function writeSeoMeta(projectId: string, meta: SeoMeta): void {
  fs.writeFileSync(metaPath(projectId), JSON.stringify(meta, null, 2));
}

interface TranscriptWord {
  word: string;
}

/** The real, spoken content of the video — reconstructed from the Whisper-transcribed
 * transcript.json (word-level timestamps), never the originally pasted script. A creator's
 * script and their actual narration can diverge (edits, ad-libs, re-recordings); SEO must
 * describe what's actually said on camera, not what was once drafted. Falls back to the
 * pasted script only if no transcript exists yet (shouldn't happen once Analysis has run,
 * but keeps this from hard-failing on an unusual project state). */
function readTranscriptText(projectId: string): string | null {
  const file = transcriptPath(projectId);
  if (fs.existsSync(file)) {
    const words: TranscriptWord[] = JSON.parse(fs.readFileSync(file, "utf-8"));
    const text = words.map((w) => w.word).join(" ").trim();
    if (text) return text;
  }
  return readScript(projectId);
}

/** Drafts title/description/tags from the project's real transcribed narration + story beats
 * via Gemini — same generation pattern `DirectorReasoning`/`SeoWriter` already establish,
 * grounded only in data that already exists for this project. */
export async function generateSeoForProject(projectId: string): Promise<SeoMeta> {
  const transcriptText = readTranscriptText(projectId);
  if (!transcriptText) throw new Error("No transcript or script found for this project yet");

  const config = readProjectConfig(projectId);
  const story: StoryDocument | null = fs.existsSync(storyPath(projectId)) ? JSON.parse(fs.readFileSync(storyPath(projectId), "utf-8")) : null;

  const settings = getSettings();
  const apiKey = process.env.GEMINI_API_KEY;

  const draft = await generateSeoDraft(
    {
      transcriptText,
      beatHeadlines: story ? story.beats.map((b) => b.headline) : config?.scenes.map((s) => s.headline) ?? [],
      durationSeconds: story?.meta.totalDurationSeconds ?? 0,
      platform: config?.meta.format === "long" ? "long" : "short",
    },
    { model: settings.copilotModel, temperature: settings.copilotTemperature, maxOutputTokens: settings.copilotMaxTokens },
    apiKey
  );

  const meta: SeoMeta = { draft, selectedTitleIndex: 0, generatedAt: new Date().toISOString() };
  writeSeoMeta(projectId, meta);
  return meta;
}

export function selectSeoTitle(projectId: string, titleIndex: number): SeoMeta {
  const meta = readSeoMeta(projectId);
  if (!meta) throw new Error("No SEO draft has been generated yet");
  if (titleIndex < 0 || titleIndex >= meta.draft.titles.length) throw new Error("Title index out of range");
  meta.selectedTitleIndex = titleIndex;
  writeSeoMeta(projectId, meta);
  return meta;
}
