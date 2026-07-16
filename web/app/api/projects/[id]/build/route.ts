import { NextRequest, NextResponse } from "next/server";
import { projectExists } from "@/lib/engineBridge/projects";
import { buildProjectConfig } from "@/lib/engineBridge/buildConfig";
import { withProductionTracking } from "@/lib/engineBridge/productionCore";

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  try {
    const config = await withProductionTracking(params.id, "composition", "CompositionEngine", "CompositionReady", async () => buildProjectConfig(params.id));
    return NextResponse.json({ config });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
