import type { CopilotPlan, CopilotResult } from "@engine/copilot/types";
import { api } from "@/lib/api";
import { ApiError } from "@/lib/friendlyError";

/** Parses a `text/event-stream` body into `{event, data}` records as they arrive — shared
 * by CopilotPanel (which shows reasoning live) and anything else that just wants the final
 * plan (DirectorScreen/SceneBlocks' Regenerate, which don't need to render the stream). */
export async function* readSSE(body: ReadableStream<Uint8Array>): AsyncGenerator<{ event: string; data: string }> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let boundary = buffer.indexOf("\n\n");
    while (boundary !== -1) {
      const raw = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      const eventMatch = raw.match(/^event: (.+)$/m);
      const dataMatch = raw.match(/^data: (.+)$/m);
      if (eventMatch && dataMatch) yield { event: eventMatch[1], data: dataMatch[1] };
      boundary = buffer.indexOf("\n\n");
    }
  }
}

/** Sends a prompt to the Copilot and resolves once the final plan is available — handles
 * both the streaming (SSE) and non-streaming (plain JSON) response shapes the route can
 * return, without the caller needing to care which mode Settings has configured. */
export async function sendCopilotPromptForPlan(
  projectId: string,
  body: { prompt: string; selectedSceneId?: string | null; selectedLayerId?: string | null },
  onReasoningChunk?: (text: string) => void
): Promise<CopilotPlan> {
  const res = await api.copilotSend(projectId, body);
  const contentType = res.headers.get("content-type") ?? "";

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new ApiError(errBody.error ?? `Request failed (${res.status})`, errBody.kind);
  }

  if (contentType.includes("text/event-stream") && res.body) {
    let finalResult: CopilotResult<CopilotPlan> | null = null;
    for await (const { event, data } of readSSE(res.body)) {
      if (event === "reasoning") {
        const { text } = JSON.parse(data);
        onReasoningChunk?.(text);
      } else if (event === "plan") {
        finalResult = JSON.parse(data);
      }
    }
    if (!finalResult) throw new Error("Stream ended without a plan");
    if (!finalResult.ok) throw new ApiError(finalResult.error.message, finalResult.error.kind);
    return finalResult.data;
  }

  const jsonBody = await res.json();
  return jsonBody.plan as CopilotPlan;
}
