import { generateContent } from "../copilot/GeminiProvider";
import { GeminiCallError } from "../copilot/GeminiClient";
import type { CopilotSettings } from "../copilot/types";
import type { EnvironmentBrief, EnvironmentProfile } from "./types";

const SYSTEM_PROMPT = `You are a production designer for a branded video. Given a short location
brief, invent ONE consistent, reusable environment profile.

Respond with JSON ONLY, exactly these fields:
{ "description": string, "features": string[], "lightingNote": string, "floorMaterial": string, "aesthetic": string }

- "features" is 3-6 short concrete set-dressing items (e.g. "glass walls", "standing desk").
- "lightingNote" is one short sentence describing the location's natural light.
- Never invent a real, identifiable company or place — this is a fictional production location.`;

function buildPrompt(brief: EnvironmentBrief): string {
  return `LOCATION BRIEF:\n${JSON.stringify(brief, null, 2)}`;
}

interface RawEnvironmentDraft {
  description: string;
  features: string[];
  lightingNote: string;
  floorMaterial: string;
  aesthetic: string;
}

function isValidDraft(v: unknown): v is RawEnvironmentDraft {
  if (!v || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r.description === "string" &&
    Array.isArray(r.features) &&
    typeof r.lightingNote === "string" &&
    typeof r.floorMaterial === "string" &&
    typeof r.aesthetic === "string"
  );
}

export async function generateEnvironmentProfile(
  brief: EnvironmentBrief,
  settings: Pick<CopilotSettings, "model" | "temperature" | "maxOutputTokens">,
  apiKey: string | undefined,
  id: string
): Promise<EnvironmentProfile> {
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
    throw new GeminiCallError(new Error("Gemini returned an unexpected environment profile shape"), "invalid_response");
  }

  const now = new Date().toISOString();
  return { id, name: brief.name, ...parsed, createdAt: now, updatedAt: now };
}
