import { generateContent, generateContentStream } from "./GeminiProvider";
import { validateCopilotResponse } from "./ResponseValidator";
import type { CopilotError, CopilotErrorKind, CopilotPlan, CopilotResult, CopilotSettings } from "./types";

export interface AskGeminiParams {
  apiKey: string | undefined;
  settings: CopilotSettings;
  systemInstruction: string;
  userMessage: string;
}

export function classifyError(err: unknown): CopilotError {
  const message = err instanceof Error ? err.message : String(err);
  const lower = message.toLowerCase();

  let kind: CopilotErrorKind = "network";
  if (lower.includes("429") || lower.includes("rate limit")) kind = "rate_limit";
  else if (lower.includes("quota") || lower.includes("resource_exhausted")) kind = "quota";
  else if (lower.includes("timeout") || lower.includes("etimedout") || lower.includes("deadline")) kind = "timeout";
  else if (lower.includes("network") || lower.includes("fetch failed") || lower.includes("enotfound") || lower.includes("econnrefused")) kind = "network";

  return { kind, message };
}

/** Thrown by any Gemini-calling function outside `askGemini`'s own try/catch (scene reasoning,
 * SEO drafting, project-score reasoning) so the classification `classifyError` already does
 * for Copilot survives up to the API route as a `.kind`, instead of a raw, unclassified
 * provider error message. */
export class GeminiCallError extends Error {
  kind: CopilotErrorKind;
  constructor(err: unknown, kind?: CopilotErrorKind) {
    const classified = classifyError(err);
    super(classified.message);
    this.name = "GeminiCallError";
    this.kind = kind ?? classified.kind;
  }
}

export function parseJson(text: string): CopilotResult<unknown> {
  const trimmed = text.trim();
  // Gemini's JSON mode should return raw JSON, but strip a defensive markdown fence
  // in case a model/config combination still wraps it.
  const unfenced = trimmed.startsWith("```") ? trimmed.replace(/^```(json)?/i, "").replace(/```$/, "").trim() : trimmed;
  try {
    return { ok: true, data: JSON.parse(unfenced) };
  } catch {
    return { ok: false, error: { kind: "invalid_response", message: "Gemini did not return valid JSON" } };
  }
}

/** Non-streaming ask — returns a fully validated plan or a typed error. Never throws. */
export async function askGemini(params: AskGeminiParams): Promise<CopilotResult<CopilotPlan>> {
  if (!params.apiKey) {
    return { ok: false, error: { kind: "missing_key", message: "GEMINI_API_KEY is not set. Add it to web/.env.local — see src/copilot/README.md." } };
  }

  let text: string;
  try {
    text = await generateContent({
      apiKey: params.apiKey,
      model: params.settings.model,
      systemInstruction: params.systemInstruction,
      userMessage: params.userMessage,
      temperature: params.settings.temperature,
      maxOutputTokens: params.settings.maxOutputTokens,
    });
  } catch (err) {
    return { ok: false, error: classifyError(err) };
  }

  const parsed = parseJson(text);
  if (!parsed.ok) return parsed;

  return validateCopilotResponse(parsed.data);
}

/** Raw streaming ask — yields text chunks as they arrive and returns the full concatenated
 * text (or a classified error) once the stream ends. Does NOT parse/validate JSON — that's
 * `Streaming.ts`'s job, since it needs to split the fenced-block convention out of the raw
 * text as it arrives (see `buildStreamingSystemPrompt`). */
export async function* streamGeminiText(params: AskGeminiParams): AsyncGenerator<string, CopilotResult<string>> {
  if (!params.apiKey) {
    return { ok: false, error: { kind: "missing_key", message: "GEMINI_API_KEY is not set. Add it to web/.env.local — see src/copilot/README.md." } };
  }

  let full = "";
  try {
    for await (const chunk of generateContentStream({
      apiKey: params.apiKey,
      model: params.settings.model,
      systemInstruction: params.systemInstruction,
      userMessage: params.userMessage,
      temperature: params.settings.temperature,
      maxOutputTokens: params.settings.maxOutputTokens,
      jsonMode: false,
    })) {
      full += chunk;
      yield chunk;
    }
  } catch (err) {
    return { ok: false, error: classifyError(err) };
  }

  return { ok: true, data: full };
}
