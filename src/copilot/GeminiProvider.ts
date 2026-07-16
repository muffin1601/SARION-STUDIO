import { GoogleGenAI } from "@google/genai";

/**
 * Thin wrapper around the official `@google/genai` SDK — the only file in this package that
 * imports it. Every other module talks to Gemini only through `GeminiClient.ts`'s typed
 * result, never touching the SDK directly.
 */
export interface GenerateParams {
  apiKey: string;
  model: string;
  systemInstruction: string;
  userMessage: string;
  temperature: number;
  maxOutputTokens: number;
  /** Defaults to true (the Copilot's action-planning contract always wants strict JSON).
   * Set to false for prose-only calls (e.g. DirectorReasoning's plain-language explanations,
   * or Streaming.ts's fenced-block convention, which can't use strict JSON mode and still
   * show live prose). */
  jsonMode?: boolean;
}

export function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({ apiKey });
}

/** Non-streaming: returns the full response text once generation completes. */
export async function generateContent(params: GenerateParams): Promise<string> {
  const client = createGeminiClient(params.apiKey);
  const response = await client.models.generateContent({
    model: params.model,
    contents: params.userMessage,
    config: {
      systemInstruction: params.systemInstruction,
      ...(params.jsonMode !== false ? { responseMimeType: "application/json" } : {}),
      temperature: params.temperature,
      maxOutputTokens: params.maxOutputTokens,
    },
  });
  return response.text ?? "";
}

/** Streaming: yields text chunks as they arrive; the caller (Streaming.ts) accumulates them
 * and parses the final concatenated text as JSON once the generator completes. */
export async function* generateContentStream(params: GenerateParams): AsyncGenerator<string> {
  const client = createGeminiClient(params.apiKey);
  const stream = await client.models.generateContentStream({
    model: params.model,
    contents: params.userMessage,
    config: {
      systemInstruction: params.systemInstruction,
      ...(params.jsonMode ? { responseMimeType: "application/json" } : {}),
      temperature: params.temperature,
      maxOutputTokens: params.maxOutputTokens,
    },
  });
  for await (const chunk of stream) {
    if (chunk.text) yield chunk.text;
  }
}
