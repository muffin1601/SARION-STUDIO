import { NextRequest, NextResponse } from "next/server";
import { projectExists } from "@/lib/engineBridge/projects";
import { generateSeoForProject, readSeoMeta, selectSeoTitle } from "@/lib/engineBridge/seo";
import { logEvent } from "@/lib/engineBridge/telemetry";
import { readJsonBody, errorResponse } from "@/lib/http";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  return NextResponse.json({ meta: readSeoMeta(params.id) });
}

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  try {
    const meta = await generateSeoForProject(params.id);
    logEvent(params.id, { type: "client", action: "seo_generated" });
    return NextResponse.json({ meta });
  } catch (err) {
    logEvent(params.id, { type: "error", context: "seo:generate", message: err instanceof Error ? err.message : String(err) });
    return errorResponse(err, "Couldn't generate SEO draft");
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const parsed = await readJsonBody<{ titleIndex?: number }>(req);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;
  if (typeof body.titleIndex !== "number") return NextResponse.json({ error: '"titleIndex" is required' }, { status: 400 });
  try {
    const meta = selectSeoTitle(params.id, body.titleIndex);
    return NextResponse.json({ meta });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Couldn't select title" }, { status: 400 });
  }
}
