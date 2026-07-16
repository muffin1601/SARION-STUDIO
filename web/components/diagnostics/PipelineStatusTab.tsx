import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { ProductionDiagnostics } from "@/lib/engineBridge/diagnostics";

const STATUS_VARIANT: Record<string, "default" | "success" | "danger" | "warning" | "outline"> = {
  queued: "outline",
  running: "warning",
  completed: "success",
  failed: "danger",
};

export function PipelineStatusTab({ jobs, currentStage }: Pick<ProductionDiagnostics, "jobs" | "currentStage">) {
  return (
    <div className="space-y-4">
      {currentStage && (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
          <p className="text-xs text-primary font-medium">Current stage: {currentStage.stageName}</p>
        </div>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Real pipeline jobs</CardTitle>
          <CardDescription>{jobs.length} job(s) recorded for this project (file-backed job store).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {jobs.length === 0 && <p className="text-sm text-muted">No jobs run yet.</p>}
          {jobs.map((job) => (
            <div key={job.id} className="rounded-lg border border-border/60 bg-background/40 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-white">{job.id}</span>
                <Badge variant={STATUS_VARIANT[job.status] ?? "outline"}>{job.status}</Badge>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {job.stages.map((s) => (
                  <span key={s.name} className="text-[10px] text-muted rounded-full bg-white/5 px-2 py-0.5">
                    {s.name}: {s.status}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
