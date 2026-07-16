import { parseJson, streamGeminiText, type AskGeminiParams } from "./GeminiClient";
import { validateCopilotResponse } from "./ResponseValidator";
import type { CopilotResult, CopilotPlan } from "./types";

const FENCE_START = "```json";
const FENCE_END = "```";

export type CopilotStreamEvent =
  | { type: "reasoning"; text: string }
  | { type: "plan"; result: CopilotResult<CopilotPlan> };

/** Splits Gemini's streamed text (prose reasoning, then a ```json fenced plan) into
 * live "reasoning" events followed by one final "plan" event — a generator any transport
 * (SSE, WebSocket, direct iteration in tests) can consume. */
export async function* streamCopilotEvents(params: AskGeminiParams): AsyncGenerator<CopilotStreamEvent> {
  let buffer = "";
  let fenceStartIndex = -1;
  let emittedUpTo = 0;

  const inner = streamGeminiText(params);
  let step = await inner.next();

  while (!step.done) {
    buffer += step.value;

    if (fenceStartIndex === -1) {
      fenceStartIndex = buffer.indexOf(FENCE_START);
      const reasoningSlice = fenceStartIndex === -1 ? buffer.slice(emittedUpTo) : buffer.slice(emittedUpTo, fenceStartIndex);
      if (reasoningSlice) {
        yield { type: "reasoning", text: reasoningSlice };
        emittedUpTo += reasoningSlice.length;
      }
    }

    step = await inner.next();
  }

  const finalResult = step.value; // CopilotResult<string> — the full raw text, or a classified error
  if (!finalResult.ok) {
    yield { type: "plan", result: finalResult };
    return;
  }

  const full = finalResult.data;
  const start = full.indexOf(FENCE_START);
  if (start === -1) {
    yield { type: "plan", result: { ok: false, error: { kind: "invalid_response", message: "Gemini's response had no ```json plan block" } } };
    return;
  }
  const afterFenceStart = full.slice(start + FENCE_START.length);
  const end = afterFenceStart.lastIndexOf(FENCE_END);
  const jsonText = end === -1 ? afterFenceStart : afterFenceStart.slice(0, end);

  const parsed = parseJson(jsonText);
  if (!parsed.ok) {
    yield { type: "plan", result: parsed };
    return;
  }
  yield { type: "plan", result: validateCopilotResponse(parsed.data) };
}

/** Adapts the event generator into a Web-standard `ReadableStream` of SSE-formatted bytes,
 * for a Next.js Route Handler to return directly as the response body. */
export function toSSEReadableStream(events: AsyncGenerator<CopilotStreamEvent>): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    async pull(controller) {
      const { value, done } = await events.next();
      if (done) {
        controller.close();
        return;
      }
      const payload = value.type === "reasoning" ? { text: value.text } : value.result;
      controller.enqueue(encoder.encode(`event: ${value.type}\ndata: ${JSON.stringify(payload)}\n\n`));
    },
  });
}
