import { NextRequest, NextResponse } from "next/server";
import { projectExists } from "@/lib/engineBridge/projects";
import { readProjectConfig, buildProjectConfig } from "@/lib/engineBridge/buildConfig";
import { generateAssetResolverReport } from "@/lib/engineBridge/assetResolverReport";

/** On-demand asset resolver report — the same check `runExportPipeline` runs automatically
 * before every render, exposed here so a creator (or a test) can see it without committing to
 * a full export. */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  try {
    const config = readProjectConfig(params.id) ?? buildProjectConfig(params.id);
    const report = generateAssetResolverReport(params.id, config);
    return NextResponse.json({ report });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Couldn't generate asset report" }, { status: 400 });
  }
}
