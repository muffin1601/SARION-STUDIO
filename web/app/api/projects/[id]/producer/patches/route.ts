import { NextRequest, NextResponse } from "next/server";
import { projectExists } from "@/lib/engineBridge/projects";
import { readProjectConfig } from "@/lib/engineBridge/buildConfig";
import { applyCopilotPlan } from "@/lib/engineBridge/copilotExecutor";
import { recordPatchHistory } from "@/lib/engineBridge/patchHistory";
import { learnFromAcceptedActions } from "@/lib/engineBridge/producerMemory";
import { logEvent } from "@/lib/engineBridge/telemetry";
import { validateCopilotResponse } from "@engine/copilot/ResponseValidator";
import { findingToActions } from "@/lib/producerPatches";
import type { ProducerFinding } from "@/lib/producerAnalysis";
import type { RawCopilotAction } from "@engine/copilot/types";
import { readJsonBody } from "@/lib/http";

/**
 * POST: turns one `ProducerFinding` into real, already-whitelisted `CopilotAction`s via
 * `findingToActions` — a proposal only, nothing is written. The Patch Review UI shows these
 * as Before/After candidates; the founder must Accept before anything is applied.
 */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const parsed = await readJsonBody<{ finding?: ProducerFinding }>(req);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;
  if (!body.finding) return NextResponse.json({ error: '"finding" is required' }, { status: 400 });

  const config = readProjectConfig(params.id);
  if (!config) return NextResponse.json({ error: "project.config.json not found — run Build first" }, { status: 400 });

  const actions = findingToActions(body.finding, config);
  return NextResponse.json({ actions });
}

/**
 * PUT: Accept — applies a proposed set of actions through the exact same, already-tested
 * `applyCopilotPlan`/`copilotExecutor` path the Copilot chat uses (re-validated here too,
 * same boundary discipline as `/copilot/apply`), then records the change into the persisted
 * Patch/Project History and updates the founder's learned preferences (AI Memory).
 */
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const parsed = await readJsonBody<{ actions?: RawCopilotAction[]; description?: string }>(req);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;
  if (!Array.isArray(body.actions) || body.actions.length === 0) {
    return NextResponse.json({ error: '"actions" must be a non-empty array' }, { status: 400 });
  }

  const validated = validateCopilotResponse({ intent: "edit_scene", reasoning: "producer patch", actions: body.actions, suggestions: [] });
  if (!validated.ok) {
    logEvent(params.id, { type: "error", context: "producer:patches:validate", message: validated.error.message });
    return NextResponse.json({ error: validated.error.message }, { status: 400 });
  }

  const configBefore = readProjectConfig(params.id);
  if (!configBefore) return NextResponse.json({ error: "project.config.json not found" }, { status: 400 });

  try {
    const { config: configAfter, executed } = applyCopilotPlan(params.id, validated.data.actions);
    const entry = recordPatchHistory(params.id, {
      description: body.description ?? "Producer patch",
      actions: validated.data.actions,
      configBefore,
      configAfter,
    });
    learnFromAcceptedActions(params.id, validated.data.actions);
    return NextResponse.json({ config: configAfter, executed, historyEntry: entry });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Couldn't apply patch";
    logEvent(params.id, { type: "error", context: "producer:patches:apply", message });
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
