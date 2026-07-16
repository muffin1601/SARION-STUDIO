import { NextRequest, NextResponse } from "next/server";
import { projectExists } from "@/lib/engineBridge/projects";
import { createJob, failJob, completeJob, getJob } from "@/lib/engineBridge/jobs";
import { runExportPipeline } from "@/lib/engineBridge/exportVideo";
import { withProductionTracking } from "@/lib/engineBridge/productionCore";

const STAGES = ["build", "verify", "bundle", "select", "render"];

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const options = await req.json().catch(() => ({}));
  const job = createJob(params.id, "export", STAGES);

  withProductionTracking(params.id, "render", "Renderer", "RenderCompleted", () => runExportPipeline(job, options))
    .then((record) => completeJob(job.id, record))
    .catch((err) => failJob(job.id, (err as Error).message));

  return NextResponse.json({ jobId: job.id, job: getJob(job.id) });
}
