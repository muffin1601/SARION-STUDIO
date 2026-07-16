import { NextRequest, NextResponse } from "next/server";
import { projectExists } from "@/lib/engineBridge/projects";
import { previewSceneComposition } from "@/lib/engineBridge/compositionPreview";
import { errorResponse } from "@/lib/http";

export async function GET(_req: NextRequest, { params }: { params: { id: string; beatId: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  try {
    const preview = previewSceneComposition(params.id, params.beatId);
    return NextResponse.json({ preview });
  } catch (err) {
    return errorResponse(err, "Couldn't compose scene preview");
  }
}
