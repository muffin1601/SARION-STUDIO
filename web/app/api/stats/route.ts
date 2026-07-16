import { NextResponse } from "next/server";
import { getProjectDiskUsageBytes, listProjects } from "@/lib/engineBridge/projects";
import { listAllRenders } from "@/lib/engineBridge/renders";

export async function GET() {
  const projects = listProjects();
  const renders = listAllRenders();
  const totalStorageBytes = projects.reduce((sum, p) => sum + getProjectDiskUsageBytes(p.id), 0);
  const totalRenderBytes = renders.reduce((sum, r) => sum + r.fileSizeBytes, 0);
  const avgQuality =
    projects.filter((p) => p.latestQualityScore !== undefined).reduce((sum, p, _i, arr) => sum + (p.latestQualityScore ?? 0) / arr.length, 0) || null;

  return NextResponse.json({
    projectCount: projects.length,
    renderCount: renders.length,
    totalStorageBytes,
    totalRenderBytes,
    averageQualityScore: avgQuality ? Math.round(avgQuality) : null,
  });
}
