import { NextRequest, NextResponse } from "next/server";
import { projectExists } from "@/lib/engineBridge/projects";
import { writeProjectConfig } from "@/lib/engineBridge/buildConfig";
import { readPatchHistory, getRollbackConfig } from "@/lib/engineBridge/patchHistory";
import { logEvent } from "@/lib/engineBridge/telemetry";
import { readJsonBody } from "@/lib/http";

/** GET: the persisted Original -> Patch -> Accepted -> Rendered timeline. */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  return NextResponse.json({ history: readPatchHistory(params.id) });
}

/** POST: Rollback — restores a prior entry's `configBefore` snapshot via the same
 * `writeProjectConfig` path the undo/redo keyboard shortcut already uses. Does not delete
 * later history entries — the rollback itself becomes visible via the config change. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const parsed = await readJsonBody<{ entryId?: string }>(req);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;
  if (!body.entryId) return NextResponse.json({ error: '"entryId" is required' }, { status: 400 });

  const config = getRollbackConfig(params.id, body.entryId);
  if (!config) return NextResponse.json({ error: "History entry not found" }, { status: 404 });

  writeProjectConfig(params.id, config);
  logEvent(params.id, { type: "edit", source: "producer-rollback" });
  return NextResponse.json({ config });
}
