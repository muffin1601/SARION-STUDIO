/**
 * Copilot — shared types only. Nothing in src/copilot/ imports `fs`, Next.js, or the
 * `@google/genai` SDK's Node-only entry point directly (GeminiProvider takes an injected
 * client factory) — this package stays as Node-agnostic as its sibling engines
 * (motion-engine, director, story-engine), even though its actual callers are web-only.
 *
 * Gemini's ONLY job is producing a `CopilotPlanResponse` (intent + reasoning + actions +
 * suggestions). Everything under `actions` must, after validation, resolve to one of the
 * 8 whitelisted engineBridge functions in `actionRegistry.ts` — there is no other path from
 * a Gemini response to a file mutation.
 */

export type CopilotIntent =
  | "edit_scene"
  | "edit_motion"
  | "edit_camera"
  | "edit_assets"
  | "edit_typography"
  | "edit_audio"
  | "edit_lighting"
  | "edit_director"
  | "edit_timeline"
  | "generate_scene";

export const COPILOT_INTENTS: CopilotIntent[] = [
  "edit_scene",
  "edit_motion",
  "edit_camera",
  "edit_assets",
  "edit_typography",
  "edit_audio",
  "edit_lighting",
  "edit_director",
  "edit_timeline",
  "generate_scene",
];

/** The 8 action types Gemini may propose — 1:1 with existing, already-tested engineBridge functions. */
export type CopilotActionType =
  | "updateScene"
  | "updateLayer"
  | "reorderScenes"
  | "splitScene"
  | "deleteScene"
  | "updateCaptionStyleOverride"
  | "updateAudioSettings"
  | "duplicateScene";

/** Raw shape Gemini is asked to emit (before validation) — every field optional/loose
 * because this is untrusted input; ResponseValidator narrows it into a `CopilotAction`. */
export interface RawCopilotAction {
  type?: string;
  sceneId?: string;
  layerId?: string;
  atFrame?: number;
  orderedSceneIds?: string[];
  patch?: Record<string, unknown>;
}

export interface RawCopilotPlanResponse {
  intent?: string;
  reasoning?: string;
  actions?: RawCopilotAction[];
  suggestions?: string[];
}

/** A single validated, whitelisted action — safe to hand to the executor as-is. */
export type CopilotAction =
  | { type: "updateScene"; sceneId: string; patch: Record<string, unknown> }
  | { type: "updateLayer"; sceneId: string; layerId: string; patch: Record<string, unknown> }
  | { type: "reorderScenes"; orderedSceneIds: string[] }
  | { type: "splitScene"; sceneId: string; atFrame: number }
  | { type: "deleteScene"; sceneId: string }
  | { type: "updateCaptionStyleOverride"; patch: Record<string, unknown> }
  | { type: "updateAudioSettings"; patch: Record<string, unknown> }
  | { type: "duplicateScene"; sceneId: string };

export interface CopilotPlan {
  intent: CopilotIntent;
  reasoning: string;
  actions: CopilotAction[];
  suggestions: string[];
}

export type CopilotErrorKind = "missing_key" | "rate_limit" | "quota" | "network" | "timeout" | "invalid_response";

export interface CopilotError {
  kind: CopilotErrorKind;
  message: string;
}

export type CopilotResult<T> = { ok: true; data: T } | { ok: false; error: CopilotError };

/** Minimal, real project-state snapshot handed to Gemini as context — never fabricated,
 * always built from what's actually on disk (see ContextBuilder.ts). */
export interface CopilotContext {
  project: { id: string; name: string; format: string; aspectRatio: string; fps: number; themeId: string; motionPackId: string; captionStyleId: string };
  selection: { sceneId: string | null; layerId: string | null };
  scenes: Array<{
    id: string;
    role: string;
    headline: string;
    durationFrames: number;
    startFrame: number;
    hasMotionDirective: boolean;
    layerCount: number;
    visible: boolean;
    locked: boolean;
  }>;
  story: { beatCount: number; totalDurationSeconds: number } | null;
  director: { scores: Record<string, number>; qualityGatePassed: boolean; topCritique: string[] } | null;
  assetCategories: string[];
  theme: { id: string; colors: Record<string, string> } | null;
  conversation: Array<{ role: "user" | "assistant"; content: string }>;
}

export interface CopilotSettings {
  model: string;
  temperature: number;
  maxOutputTokens: number;
  streaming: boolean;
  systemPromptOverride?: string;
}

export const DEFAULT_COPILOT_SETTINGS: CopilotSettings = {
  model: "gemini-2.0-flash",
  temperature: 0.6,
  maxOutputTokens: 2048,
  streaming: true,
};
