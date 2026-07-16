import { generateContent } from "./GeminiProvider";
import { GeminiCallError } from "./GeminiClient";
import type { CopilotSettings } from "./types";
import { CHECKLIST_CATEGORIES, type ChecklistCategory, type ChecklistItem } from "../asset-engine/AssetChecklist";

/** One real story beat, exactly as produced by the Story Engine — the Asset Planner is
 * grounded only in scenes that actually exist for this project, never inventing new ones. */
export interface AssetPlannerBeatInput {
  beatId: string;
  sceneIndex: number; // 1-based
  headline: string;
  purpose: string;
  dominantEmotion: string;
  cameraType: string;
  motionIntensity: string;
  pace: string;
  start: number;
  end: number;
  existingSuggestedAssets: string[]; // asset names already resolved by VisualSuggestionEngine
}

export interface AssetPlannerInput {
  beats: AssetPlannerBeatInput[];
  platform: "shorts" | "tiktok" | "instagram" | "long";
  brandName?: string;
}

/** Raw shape the model is asked to return — `id`/`sceneIndex` are assigned afterward from the
 * real input beats, never trusted from the model. `beatId` IS echoed by the model (it's given
 * the real beat ids in the prompt) so each item can be grouped under its actual beat, and is
 * cross-checked against the known id set after parsing rather than trusted blindly. */
type RawChecklistItem = Omit<ChecklistItem, "id" | "sceneIndex">;

export interface AssetChecklistDraft {
  items: RawChecklistItem[];
}

const CATEGORY_LIST = CHECKLIST_CATEGORIES.join(", ");

const SYSTEM_PROMPT = `You are an experienced YouTube creative director acting as an AI Asset Director. You are given the real, already-generated story beats (scenes) of a video that has NOT been assembled yet — no footage has been collected. Your job is to translate the script into a complete production asset checklist so a beginner knows exactly what to collect before the video can be edited to look like a professionally produced YouTube video, not a slideshow.

For EVERY beat given, decide which asset categories are genuinely needed to make that scene visually compelling (do not force every category onto every scene — most scenes need 1-4 items, some need more). Valid categories are ONLY: ${CATEGORY_LIST}.

For each asset you decide is needed, output an object with EXACTLY these fields:
- "beatId": the exact "beatId" string of the beat this asset belongs to, copied verbatim from the input — never invent or alter it
- "category": one of the valid categories above
- "name": short human label, e.g. "Programmer Coding"
- "purpose": one sentence — why this scene needs it
- "description": a detailed, concrete visual description of what it should look like (subject, setting, lighting, mood, camera style)
- "searchKeywords": 3-6 short stock-search-style keyword phrases
- "aiPrompt": a rich, ready-to-use single-paragraph prompt suitable BOTH as a stock-footage/stock-photo search query AND as an AI image/video generation prompt (camera movement, lighting, orientation, no visible logos unless it's a logo asset, minimum duration if applicable)
- "style": 1-4 short style tags, e.g. ["dark", "cinematic", "modern"]
- "orientation": "landscape" | "portrait" | "square" | "any"
- "quality": "4K" | "1080p" | "any"
- "acceptedFormats": array of lowercase file extensions appropriate for the category (video categories: ["mp4"], image/logo/icon/overlay/mask categories: ["png","jpg","webp","svg"], audio categories: ["mp3","wav"])
- "durationSeconds": approximate on-screen duration in seconds (a number) for time-based categories (video, animation, sfx, music, transition); omit for static categories (logo, icon, image, screenshot, branding)
- "appearsAtSeconds": the beat's start time in seconds (a number) — use the beat's given "start" value
- "required": true only if the scene would look noticeably worse/incomplete without it; false for nice-to-have polish
- "alternatives": optional array of 1-3 short alternative search ideas if the primary one is hard to find

Ground every item in the ACTUAL beat content given (headline, purpose, emotion, camera/motion/pace) — never invent scenes or content the beats don't support. Respond with JSON ONLY: { "items": [ ... ] } — no markdown, no commentary.`;

export function buildAssetPlannerPrompt(input: AssetPlannerInput): string {
  return `VIDEO DATA:\n${JSON.stringify(input, null, 2)}`;
}

function isValidCategory(value: unknown): value is ChecklistCategory {
  return typeof value === "string" && (CHECKLIST_CATEGORIES as string[]).includes(value);
}

function isValidRawItem(item: unknown): item is RawChecklistItem {
  if (!item || typeof item !== "object") return false;
  const r = item as Record<string, unknown>;
  return (
    typeof r.beatId === "string" &&
    isValidCategory(r.category) &&
    typeof r.name === "string" &&
    typeof r.purpose === "string" &&
    typeof r.description === "string" &&
    Array.isArray(r.searchKeywords) &&
    typeof r.aiPrompt === "string" &&
    Array.isArray(r.style) &&
    typeof r.orientation === "string" &&
    typeof r.quality === "string" &&
    Array.isArray(r.acceptedFormats) &&
    typeof r.appearsAtSeconds === "number" &&
    typeof r.required === "boolean"
  );
}

export async function generateAssetChecklistDraft(
  input: AssetPlannerInput,
  settings: Pick<CopilotSettings, "model" | "temperature" | "maxOutputTokens">,
  apiKey: string | undefined
): Promise<AssetChecklistDraft> {
  if (!apiKey) {
    throw new GeminiCallError(new Error("GEMINI_API_KEY is not set — see src/copilot/README.md."), "missing_key");
  }
  let raw: string;
  try {
    raw = await generateContent({
      apiKey,
      model: settings.model,
      systemInstruction: SYSTEM_PROMPT,
      userMessage: buildAssetPlannerPrompt(input),
      temperature: settings.temperature,
      maxOutputTokens: settings.maxOutputTokens,
      jsonMode: true,
    });
  } catch (err) {
    throw new GeminiCallError(err);
  }
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed.items) || !parsed.items.every(isValidRawItem)) {
    throw new GeminiCallError(new Error("Gemini returned an unexpected asset checklist shape"), "invalid_response");
  }
  const knownBeatIds = new Set(input.beats.map((b) => b.beatId));
  const items = (parsed.items as RawChecklistItem[]).filter((item) => knownBeatIds.has(item.beatId));
  return { items };
}
