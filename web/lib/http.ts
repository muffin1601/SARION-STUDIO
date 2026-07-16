import { NextRequest, NextResponse } from "next/server";
import { GeminiCallError } from "@engine/copilot/GeminiClient";

/**
 * Turns any caught error into a structured JSON error response. When the error is a
 * `GeminiCallError`, its `.kind` ("rate_limit", "quota", "timeout", "missing_key", ...) rides
 * along so the client can show a short, friendly sentence instead of the raw provider error
 * text that `.message` still carries for logging — see `web/lib/friendlyError.ts`.
 */
export function errorResponse(err: unknown, fallbackMessage: string, status = 400): NextResponse {
  const message = err instanceof Error ? err.message : fallbackMessage;
  const kind = err instanceof GeminiCallError ? err.kind : undefined;
  return NextResponse.json({ error: message, ...(kind ? { kind } : {}) }, { status });
}

/**
 * `req.json()` throws an uncaught `SyntaxError` on a malformed/empty body, which Next.js
 * turns into a bare 500 with no response body — no structured error for the client to show,
 * and no useful diagnostic beyond a server-side stack trace. Every route that reads a JSON
 * body should go through this instead of calling `req.json()` directly.
 */
export async function readJsonBody<T>(req: NextRequest): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  try {
    const data = (await req.json()) as T;
    return { ok: true, data };
  } catch {
    return { ok: false, response: NextResponse.json({ error: "Request body must be valid JSON" }, { status: 400 }) };
  }
}

/** Same failure mode as `readJsonBody`, one level worse in practice: `req.formData()` throws
 * a raw `TypeError` (not a catchable-by-shape error) whenever the request's Content-Type
 * isn't `multipart/form-data`/`application/x-www-form-urlencoded` — verified live against
 * `/voice` and `/assets/upload` by sending a JSON body, both producing a bare empty 500. */
export async function readFormData(req: NextRequest): Promise<{ ok: true; data: FormData } | { ok: false; response: NextResponse }> {
  try {
    const data = await req.formData();
    return { ok: true, data };
  } catch {
    return { ok: false, response: NextResponse.json({ error: "Request must be sent as multipart/form-data" }, { status: 400 }) };
  }
}
