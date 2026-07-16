import { generateContent } from "./GeminiProvider";
import { GeminiCallError } from "./GeminiClient";
import type { CopilotSettings } from "./types";

/** The real, per-scene data the Director Screen shows — assembled from story.json +
 * direction.json + project.config.json by the web route, never fabricated. */
export interface SceneReasoningInput {
  headline: string;
  transcriptText: string;
  role: string;
  dominantEmotion: string;
  intensity: number;
  pace: string;
  cameraType: string;
  cameraSpeed: string;
  motionIntensity: string;
  attentionScore: number;
  predictedDrop: boolean;
  audioEmphasis: string;
  assetNames: string[];
}

const SYSTEM_PROMPT = `You are a film director explaining editing decisions to the creator in plain, confident language.
Given real per-scene data (camera, motion, emotion, retention score, assets), write 2-4 short sentences explaining
WHY these choices make sense for this scene — e.g. "Using a push camera because retention tends to drop here" or
"Motion intensity is bold because the dominant emotion is excitement." Ground every sentence in the actual data
given — never invent a value not present in the input. If a predicted drop is flagged, mention it and what
addresses it. No preamble, no bullet points, just the sentences.`;

export function buildReasoningPrompt(input: SceneReasoningInput): string {
  return `SCENE DATA:\n${JSON.stringify(input, null, 2)}`;
}

/** The real, whole-project Creator Score data — assembled by the web route from
 * direction.json + the computed creatorScore.ts extensions, never fabricated. */
export interface ProjectScoreReasoningInput {
  scores: Record<string, number>;
  topFindings: string[];
  sceneCount: number;
}

const PROJECT_SCORE_SYSTEM_PROMPT = `You are a professional creative producer explaining a project's overall Creator Score to its founder.
Given the real whole-project scores (hook, retention, motion, story, cta, visual energy, readability, pacing, audio, overall)
and the top findings from analysis, write 2-4 short sentences explaining WHY the scores are what they are — cite the
actual numbers and findings given. Never invent a value not present in the input. No preamble, no bullet points, just
the sentences.`;

export function buildProjectScoreReasoningPrompt(input: ProjectScoreReasoningInput): string {
  return `PROJECT SCORE DATA:\n${JSON.stringify(input, null, 2)}`;
}

export async function generateProjectScoreReasoning(
  input: ProjectScoreReasoningInput,
  settings: Pick<CopilotSettings, "model" | "temperature" | "maxOutputTokens">,
  apiKey: string | undefined
): Promise<string> {
  if (!apiKey) {
    throw new GeminiCallError(new Error("GEMINI_API_KEY is not set — see src/copilot/README.md."), "missing_key");
  }
  try {
    return await generateContent({
      apiKey,
      model: settings.model,
      systemInstruction: PROJECT_SCORE_SYSTEM_PROMPT,
      userMessage: buildProjectScoreReasoningPrompt(input),
      temperature: settings.temperature,
      maxOutputTokens: Math.min(settings.maxOutputTokens, 300),
      jsonMode: false,
    });
  } catch (err) {
    throw new GeminiCallError(err);
  }
}

export async function generateSceneReasoning(
  input: SceneReasoningInput,
  settings: Pick<CopilotSettings, "model" | "temperature" | "maxOutputTokens">,
  apiKey: string | undefined
): Promise<string> {
  if (!apiKey) {
    throw new GeminiCallError(new Error("GEMINI_API_KEY is not set — see src/copilot/README.md."), "missing_key");
  }
  try {
    return await generateContent({
      apiKey,
      model: settings.model,
      systemInstruction: SYSTEM_PROMPT,
      userMessage: buildReasoningPrompt(input),
      temperature: settings.temperature,
      maxOutputTokens: Math.min(settings.maxOutputTokens, 300),
      jsonMode: false,
    });
  } catch (err) {
    throw new GeminiCallError(err);
  }
}
