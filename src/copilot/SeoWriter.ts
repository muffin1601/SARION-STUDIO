import { generateContent } from "./GeminiProvider";
import { GeminiCallError } from "./GeminiClient";
import type { CopilotSettings } from "./types";

/** The real, already-produced project data an SEO draft is grounded in — the full
 * transcript (real narration) and the story's headline per beat — never fabricated. */
export interface SeoInput {
  transcriptText: string;
  beatHeadlines: string[];
  durationSeconds: number;
  platform: "short" | "long";
}

export interface SeoDraft {
  titles: string[];
  description: string;
  tags: string[];
}

const SYSTEM_PROMPT = `You are a YouTube SEO specialist writing metadata for a real, already-produced video.
Given its real transcript and per-scene headlines, write:
- "titles": exactly 5 distinct title options, each under 100 characters, each with a different
  angle (curiosity, benefit, number/list, question, bold claim) — never generic clickbait that
  the transcript doesn't support.
- "description": 2-3 sentences summarizing the real content, followed by a blank line and a
  timestamped outline using the real scene headlines given (format "0:00 Headline").
- "tags": 8-15 relevant tags/keywords, ordered most to least specific, drawn from the actual
  transcript content — never invented topics the video doesn't cover.

Respond with JSON ONLY: { "titles": string[], "description": string, "tags": string[] }.`;

export function buildSeoPrompt(input: SeoInput): string {
  return `VIDEO DATA:\n${JSON.stringify(input, null, 2)}`;
}

export async function generateSeoDraft(
  input: SeoInput,
  settings: Pick<CopilotSettings, "model" | "temperature" | "maxOutputTokens">,
  apiKey: string | undefined
): Promise<SeoDraft> {
  if (!apiKey) {
    throw new GeminiCallError(new Error("GEMINI_API_KEY is not set — see src/copilot/README.md."), "missing_key");
  }
  let raw: string;
  try {
    raw = await generateContent({
      apiKey,
      model: settings.model,
      systemInstruction: SYSTEM_PROMPT,
      userMessage: buildSeoPrompt(input),
      temperature: settings.temperature,
      maxOutputTokens: settings.maxOutputTokens,
      jsonMode: true,
    });
  } catch (err) {
    throw new GeminiCallError(err);
  }
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed.titles) || typeof parsed.description !== "string" || !Array.isArray(parsed.tags)) {
    throw new GeminiCallError(new Error("Gemini returned an unexpected SEO draft shape"), "invalid_response");
  }
  return { titles: parsed.titles, description: parsed.description, tags: parsed.tags };
}
