import { NextRequest, NextResponse } from "next/server";
import { projectExists } from "@/lib/engineBridge/projects";
import { generateAssetChecklistForProject, getChecklistWithStatus, skipChecklistItem, unskipChecklistItem } from "@/lib/engineBridge/assetChecklist";
import { logEvent } from "@/lib/engineBridge/telemetry";
import { readJsonBody, errorResponse } from "@/lib/http";
import { withProductionTracking } from "@/lib/engineBridge/productionCore";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const { checklist, status, missingRequired } = getChecklistWithStatus(params.id);
  return NextResponse.json({ checklist, status, missingRequired });
}

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  try {
    const checklist = await withProductionTracking(params.id, "checklist", "AssetPlanner", "AssetGenerated", () => generateAssetChecklistForProject(params.id));
    logEvent(params.id, { type: "client", action: "asset_checklist_generated" });
    return NextResponse.json({ checklist });
  } catch (err) {
    logEvent(params.id, { type: "error", context: "asset-checklist:generate", message: err instanceof Error ? err.message : String(err) });
    return errorResponse(err, "Couldn't generate asset checklist");
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const parsed = await readJsonBody<{ itemId?: string; action?: "skip" | "unskip" }>(req);
  if (!parsed.ok) return parsed.response;
  const { itemId, action } = parsed.data;
  if (!itemId || (action !== "skip" && action !== "unskip")) {
    return NextResponse.json({ error: '"itemId" and "action" ("skip" | "unskip") are required' }, { status: 400 });
  }
  const status = action === "skip" ? skipChecklistItem(params.id, itemId) : unskipChecklistItem(params.id, itemId);
  return NextResponse.json({ status });
}
