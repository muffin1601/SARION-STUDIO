import { NextRequest, NextResponse } from "next/server";
import { projectExists } from "@/lib/engineBridge/projects";
import { generateThumbnailCandidates, readThumbnailMeta, selectThumbnailCandidate } from "@/lib/engineBridge/thumbnail";
import { logEvent } from "@/lib/engineBridge/telemetry";
import { readJsonBody } from "@/lib/http";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  return NextResponse.json({ meta: readThumbnailMeta(params.id) });
}

/** Generates real candidate thumbnails from actual rendered frames of the project. */
export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  try {
    const meta = await generateThumbnailCandidates(params.id);
    logEvent(params.id, { type: "client", action: "thumbnail_generated", candidateCount: meta.candidates.length });
    return NextResponse.json({ meta });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Couldn't generate thumbnails";
    logEvent(params.id, { type: "error", context: "thumbnail:generate", message });
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

/** Selects one already-generated candidate as the project's chosen thumbnail — the only
 * mutation here is which candidate is marked selected; nothing renders again. */
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const parsed = await readJsonBody<{ candidateId?: string }>(req);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;
  if (!body.candidateId) return NextResponse.json({ error: '"candidateId" is required' }, { status: 400 });
  try {
    const meta = selectThumbnailCandidate(params.id, body.candidateId);
    return NextResponse.json({ meta });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Couldn't select thumbnail" }, { status: 400 });
  }
}
