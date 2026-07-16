import { NextRequest, NextResponse } from "next/server";
import { projectExists } from "@/lib/engineBridge/projects";
import { readProductionBlueprint, generateProductionBlueprintForProject } from "@/lib/engineBridge/production";
import { logEvent } from "@/lib/engineBridge/telemetry";
import { errorResponse } from "@/lib/http";
import { withProductionTracking } from "@/lib/engineBridge/productionCore";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  return NextResponse.json({ blueprint: readProductionBlueprint(params.id) });
}

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  try {
    const blueprint = await withProductionTracking(params.id, "planning", "DirectorAI", "ShotPlanned", () => generateProductionBlueprintForProject(params.id));
    logEvent(params.id, { type: "client", action: "production_blueprint_generated" });
    return NextResponse.json({ blueprint });
  } catch (err) {
    logEvent(params.id, { type: "error", context: "production:generate", message: err instanceof Error ? err.message : String(err) });
    return errorResponse(err, "Couldn't generate production blueprint");
  }
}
