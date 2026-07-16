import { generateContent } from "../copilot/GeminiProvider";
import { GeminiCallError } from "../copilot/GeminiClient";
import type { CopilotSettings } from "../copilot/types";
import type { CharacterBrief, CharacterProfile } from "./types";

const SYSTEM_PROMPT = `You are a casting director and character designer for a branded video production.
Given a short brief (a name and their role in the brand), invent ONE consistent, production-ready character profile.

Respond with JSON ONLY, exactly these fields:
{ "age": number, "hair": string, "voice": string, "accent": string, "clothes": string,
  "accessories": string[], "expressions": string[], "walkingStyle": string }

- "voice" should be a short descriptive voice style (e.g. "warm, confident alto"), not a real person's name.
- "accessories"/"expressions" are each 2-4 short items.
- Keep every field consistent with the stated brandRole (e.g. a "Founder" reads as confident/professional, not casual).
- Never invent a surname, backstory, or biography beyond what's asked for.`;

function buildPrompt(brief: CharacterBrief): string {
  return `CHARACTER BRIEF:\n${JSON.stringify(brief, null, 2)}`;
}

interface RawCharacterDraft {
  age: number;
  hair: string;
  voice: string;
  accent: string;
  clothes: string;
  accessories: string[];
  expressions: string[];
  walkingStyle: string;
}

function isValidDraft(v: unknown): v is RawCharacterDraft {
  if (!v || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r.age === "number" &&
    typeof r.hair === "string" &&
    typeof r.voice === "string" &&
    typeof r.accent === "string" &&
    typeof r.clothes === "string" &&
    Array.isArray(r.accessories) &&
    Array.isArray(r.expressions) &&
    typeof r.walkingStyle === "string"
  );
}

export async function generateCharacterProfile(
  brief: CharacterBrief,
  settings: Pick<CopilotSettings, "model" | "temperature" | "maxOutputTokens">,
  apiKey: string | undefined,
  id: string
): Promise<CharacterProfile> {
  if (!apiKey) throw new GeminiCallError(new Error("GEMINI_API_KEY is not set — see src/copilot/README.md."), "missing_key");

  let raw: string;
  try {
    raw = await generateContent({
      apiKey,
      model: settings.model,
      systemInstruction: SYSTEM_PROMPT,
      userMessage: buildPrompt(brief),
      temperature: settings.temperature,
      maxOutputTokens: settings.maxOutputTokens,
      jsonMode: true,
    });
  } catch (err) {
    throw new GeminiCallError(err);
  }

  const parsed = JSON.parse(raw);
  if (!isValidDraft(parsed)) {
    throw new GeminiCallError(new Error("Gemini returned an unexpected character profile shape"), "invalid_response");
  }

  const now = new Date().toISOString();
  return {
    id,
    name: brief.name,
    brandRole: brief.brandRole,
    faceId: null,
    ...parsed,
    createdAt: now,
    updatedAt: now,
  };
}
