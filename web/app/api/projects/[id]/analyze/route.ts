import { NextRequest, NextResponse } from "next/server";
import { projectExists } from "@/lib/engineBridge/projects";
import { createJob, failJob, completeJob, getJob } from "@/lib/engineBridge/jobs";
import { runAnalyzePipeline } from "@/lib/engineBridge/analyze";
import { withProductionTracking } from "@/lib/engineBridge/productionCore";

const STAGES = ["transcribe", "assets", "story", "director"];

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const job = createJob(params.id, "analyze", STAGES);

  // Fire and forget — the client polls /analyze/status?jobId=... for progress.
  // This is a genuinely async local job, not a simulated delay: it really
  // shells out to Whisper and really calls buildStory()/direct().
  withProductionTracking(params.id, "analyze", "StoryEngine", "StoryboardReady", () => runAnalyzePipeline(job))
    .then(() => completeJob(job.id))
    .catch((err) => failJob(job.id, (err as Error).message));

  return NextResponse.json({ jobId: job.id, job: getJob(job.id) });
}
