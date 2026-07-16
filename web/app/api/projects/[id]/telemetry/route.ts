import { NextRequest, NextResponse } from "next/server";
import { projectExists } from "@/lib/engineBridge/projects";
import { logEvent, readEvents } from "@/lib/engineBridge/telemetry";
import type { TelemetryEvent } from "@/lib/engineBridge/telemetry";
import { readJsonBody } from "@/lib/http";

/** The only chokepoint for client-only interactions that have no server-side mutation
 * (panel switches, tab switches, asset searches) — everything else is logged directly at
 * its real mutation chokepoint (scenes route, copilotExecutor, exportVideo). */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const parsed = await readJsonBody<TelemetryEvent>(req);
  if (!parsed.ok) return parsed.response;
  logEvent(params.id, parsed.data);
  return NextResponse.json({ ok: true });
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  return NextResponse.json({ events: readEvents(params.id) });
}
