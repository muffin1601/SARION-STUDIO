import { NextRequest, NextResponse } from "next/server";
import { projectExists } from "@/lib/engineBridge/projects";
import { applyCopilotPlan } from "@/lib/engineBridge/copilotExecutor";
import { validateCopilotResponse } from "@engine/copilot/ResponseValidator";
import type { RawCopilotAction } from "@engine/copilot/types";
import { logEvent } from "@/lib/engineBridge/telemetry";
import { readJsonBody } from "@/lib/http";

/**
 * Applies a set of already-proposed (and, in the panel, user-reviewed) actions. Re-validates
 * them here too — never trusts that the client only ever sends back exactly what the
 * `/copilot` route proposed; this is the actual boundary that can mutate `project.config.json`.
 */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const parsed = await readJsonBody<{ actions?: RawCopilotAction[] }>(req);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;
  if (!Array.isArray(body.actions)) {
    return NextResponse.json({ error: '"actions" must be an array' }, { status: 400 });
  }

  const validated = validateCopilotResponse({ intent: "edit_scene", reasoning: "apply", actions: body.actions, suggestions: [] });
  if (!validated.ok) {
    logEvent(params.id, { type: "error", context: "copilot:apply:validate", message: validated.error.message });
    return NextResponse.json({ error: validated.error.message }, { status: 400 });
  }

  try {
    const { config, executed } = applyCopilotPlan(params.id, validated.data.actions);
    return NextResponse.json({ config, executed });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Couldn't apply plan";
    logEvent(params.id, { type: "error", context: "copilot:apply", message });
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
