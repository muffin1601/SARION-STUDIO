import fs from "fs";
import { NextRequest, NextResponse } from "next/server";
import { STUDIO_ROOT } from "@/lib/engineBridge/paths";
import { projectExists, storyPath } from "@/lib/engineBridge/projects";
import { readProjectConfig, readDirection } from "@/lib/engineBridge/buildConfig";
import { getSettings } from "@/lib/engineBridge/settings";
import { readCopilotHistory, appendCopilotHistory } from "@/lib/engineBridge/copilotHistory";
import { readProducerMemory, describeProducerPreferences } from "@/lib/engineBridge/producerMemory";
import { readJsonBody } from "@/lib/http";
import { logEvent } from "@/lib/engineBridge/telemetry";
import { createDefaultAssetEngine } from "@engine/asset-engine/AssetEngine";
import { buildCopilotContext } from "@engine/copilot/ContextBuilder";
import { buildStreamingSystemPrompt, buildSystemPrompt, buildUserMessage } from "@engine/copilot/PromptBuilder";
import { askGemini } from "@engine/copilot/GeminiClient";
import { streamCopilotEvents, toSSEReadableStream, type CopilotStreamEvent } from "@engine/copilot/Streaming";
import { planActions } from "@engine/copilot/ActionPlanner";
import { recentTurnsForContext } from "@engine/copilot/ConversationMemory";
import themesJson from "@engine/presets/themes.json";
import type { StoryDocument } from "@engine/story-engine/types";
import type { DirectionDocument } from "@engine/director/types";
import type { Theme } from "@engine/types";
import type { CopilotContext } from "@engine/copilot/types";

const THEMES = themesJson as Theme[];

interface CopilotRequestBody {
  prompt: string;
  selectedSceneId?: string | null;
  selectedLayerId?: string | null;
}

function gatherContext(projectId: string, body: CopilotRequestBody) {
  const config = readProjectConfig(projectId);
  if (!config) throw new Error("project.config.json not found — run Build first");

  let story: { beatCount: number; totalDurationSeconds: number } | null = null;
  if (fs.existsSync(storyPath(projectId))) {
    const doc: StoryDocument = JSON.parse(fs.readFileSync(storyPath(projectId), "utf-8"));
    story = { beatCount: doc.beats.length, totalDurationSeconds: doc.meta.totalDurationSeconds };
  }

  const direction: DirectionDocument | null = readDirection(projectId);

  const assetEngine = createDefaultAssetEngine(STUDIO_ROOT);
  assetEngine.reindex();

  const theme = THEMES.find((t) => t.id === config.meta.themeId) ?? THEMES[0];
  const history = readCopilotHistory(projectId);

  const context = buildCopilotContext({
    config,
    selectedSceneId: body.selectedSceneId ?? null,
    selectedLayerId: body.selectedLayerId ?? null,
    story,
    direction: direction ? { scores: direction.scores as unknown as Record<string, number>, qualityGatePassed: direction.qualityGate.passed, critique: direction.critique } : null,
    assetCategories: assetEngine.getCategories(),
    themeColors: theme.colors as unknown as Record<string, string>,
    conversation: recentTurnsForContext(history),
  });

  return { config, context };
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  return NextResponse.json({ history: readCopilotHistory(params.id) });
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const parsed = await readJsonBody<CopilotRequestBody>(req);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;
  if (!body.prompt || typeof body.prompt !== "string") {
    return NextResponse.json({ error: '"prompt" is required' }, { status: 400 });
  }

  let context: CopilotContext;
  try {
    ({ context } = gatherContext(params.id, body));
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Couldn't build context" }, { status: 400 });
  }

  const settings = getSettings();
  const apiKey = process.env.GEMINI_API_KEY;
  const founderPreferences = describeProducerPreferences(readProducerMemory(params.id));
  const copilotSettings = {
    model: settings.copilotModel,
    temperature: settings.copilotTemperature,
    maxOutputTokens: settings.copilotMaxTokens,
    streaming: settings.copilotStreaming,
    systemPromptOverride: settings.copilotSystemPromptOverride,
  };

  if (!settings.copilotStreaming) {
    const result = await askGemini({
      apiKey,
      settings: copilotSettings,
      systemInstruction: buildSystemPrompt(copilotSettings, founderPreferences),
      userMessage: buildUserMessage(body.prompt, context),
    });

    if (!result.ok) {
      logEvent(params.id, { type: "error", context: "copilot:askGemini", message: result.error.message });
      return NextResponse.json({ error: result.error.message, kind: result.error.kind }, { status: result.error.kind === "missing_key" ? 400 : 502 });
    }

    const planned = planActions(result.data, context);
    appendCopilotHistory(params.id, { role: "user", content: body.prompt, timestamp: new Date().toISOString() });
    appendCopilotHistory(params.id, { role: "assistant", content: result.data.reasoning, timestamp: new Date().toISOString() });
    logEvent(params.id, { type: "copilot_turn", prompt: body.prompt, intent: result.data.intent, actionCount: planned.actions.length });

    return NextResponse.json({
      plan: { ...result.data, actions: planned.actions, suggestions: [...result.data.suggestions, ...planned.warnings] },
    });
  }

  const events = streamCopilotEvents({
    apiKey,
    settings: copilotSettings,
    systemInstruction: buildStreamingSystemPrompt(copilotSettings, founderPreferences),
    userMessage: buildUserMessage(body.prompt, context),
  });

  async function* withSideEffects(): AsyncGenerator<CopilotStreamEvent> {
    for await (const event of events) {
      if (event.type === "reasoning") {
        yield event;
        continue;
      }
      if (event.result.ok) {
        const planned = planActions(event.result.data, context);
        appendCopilotHistory(params.id, { role: "user", content: body.prompt, timestamp: new Date().toISOString() });
        appendCopilotHistory(params.id, { role: "assistant", content: event.result.data.reasoning, timestamp: new Date().toISOString() });
        logEvent(params.id, { type: "copilot_turn", prompt: body.prompt, intent: event.result.data.intent, actionCount: planned.actions.length });
        yield {
          type: "plan",
          result: { ok: true, data: { ...event.result.data, actions: planned.actions, suggestions: [...event.result.data.suggestions, ...planned.warnings] } },
        };
      } else {
        logEvent(params.id, { type: "error", context: "copilot:stream", message: event.result.error.message });
        yield event;
      }
    }
  }

  return new Response(toSSEReadableStream(withSideEffects()), {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" },
  });
}
