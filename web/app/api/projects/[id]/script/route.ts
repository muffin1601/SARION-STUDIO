import { NextRequest, NextResponse } from "next/server";
import { projectExists, readScript, saveScript } from "@/lib/engineBridge/projects";
import { readJsonBody } from "@/lib/http";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  return NextResponse.json({ script: readScript(params.id) ?? "" });
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const parsed = await readJsonBody<{ script?: string }>(req);
  if (!parsed.ok) return parsed.response;
  const { script } = parsed.data;
  if (typeof script !== "string" || !script.trim()) {
    return NextResponse.json({ error: "script text is required" }, { status: 400 });
  }
  saveScript(params.id, script);

  const words = script.trim().split(/\s+/).length;
  const estimatedSeconds = Math.round((words / 150) * 60); // ~150 wpm average narration pace
  const estimatedScenes = Math.max(1, script.split(/[.!?]+/).filter((s) => s.trim()).length);

  return NextResponse.json({ saved: true, wordCount: words, estimatedSeconds, estimatedScenes });
}
