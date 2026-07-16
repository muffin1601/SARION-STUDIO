"use client";
import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useWizardStore } from "@/lib/stores/wizardStore";
import { api } from "@/lib/api";
import { useToast } from "@/components/ui/Toast";
import { Loader2, CheckCircle2, XCircle, Circle, Play } from "lucide-react";
import type { JobStageStatus } from "@/lib/engineBridge/types";

const STAGE_LABELS: Record<string, string> = {
  transcribe: "Whisper transcription",
  assets: "Asset Engine",
  story: "Story Engine",
  director: "AI Director",
};

const STATUS_ICON: Record<JobStageStatus, React.ReactNode> = {
  queued: <Circle className="h-4 w-4 text-white/25" />,
  running: <Loader2 className="h-4 w-4 text-primary animate-spin" />,
  completed: <CheckCircle2 className="h-4 w-4 text-success" />,
  failed: <XCircle className="h-4 w-4 text-danger" />,
};

export function Step4Analysis() {
  const wizard = useWizardStore();
  const toast = useToast();
  const projectId = wizard.projectId!;
  const [jobId, setJobId] = useState<string | null>(wizard.analyzeJobId);

  const startMutation = useMutation({
    mutationFn: () => api.startAnalyze(projectId),
    onSuccess: ({ jobId: id }) => {
      setJobId(id);
      wizard.setField("analyzeJobId", id);
    },
    onError: (err: Error) => toast.push({ title: "Couldn't start analysis", description: err.message, variant: "error" }),
  });

  const statusQuery = useQuery({
    queryKey: ["analyzeStatus", projectId, jobId],
    queryFn: () => api.analyzeStatus(projectId, jobId!),
    enabled: !!jobId,
    refetchInterval: (query) => (query.state.data?.job.status === "running" || query.state.data?.job.status === "queued" ? 800 : false),
  });

  const projectQuery = useQuery({
    queryKey: ["project", projectId],
    queryFn: () => api.getProject(projectId),
    enabled: statusQuery.data?.job.status === "completed",
  });

  const job = statusQuery.data?.job;

  useEffect(() => {
    if (job?.status === "failed") toast.push({ title: "Analysis failed", description: job.error, variant: "error" });
  }, [job?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const direction = projectQuery.data?.directionSummary;
  const story = projectQuery.data?.storySummary;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Analysis</CardTitle>
          <CardDescription>Runs Whisper, the Asset Engine, Story Engine, and AI Director on your script + voice.</CardDescription>
        </CardHeader>
        <CardContent>
          {!jobId ? (
            <Button size="lg" onClick={() => startMutation.mutate()} disabled={startMutation.isPending}>
              <Play className="h-4 w-4" /> Run analysis
            </Button>
          ) : (
            <div className="space-y-3">
              {job?.stages.map((stage) => (
                <div key={stage.name} className="flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3">
                  {STATUS_ICON[stage.status]}
                  <div className="flex-1">
                    <p className="text-sm text-white">{STAGE_LABELS[stage.name] ?? stage.name}</p>
                    {stage.message && <p className="text-xs text-muted mt-0.5">{stage.message}</p>}
                  </div>
                  <Badge variant={stage.status === "completed" ? "success" : stage.status === "failed" ? "danger" : "outline"}>
                    {stage.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {job?.status === "completed" && story && direction && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-2 gap-4">
          <Card className="p-5">
            <p className="text-xs text-muted uppercase tracking-wide">Story summary</p>
            <p className="text-white mt-2 text-sm">
              {story.beatCount} scenes across {story.actCount} acts · {story.totalDurationSeconds.toFixed(1)}s runtime
            </p>
            <p className="text-xs text-muted mt-1">Template: {story.sceneTemplateId}</p>
          </Card>
          <Card className="p-5">
            <p className="text-xs text-muted uppercase tracking-wide">Quality score</p>
            <p className="text-3xl font-display font-semibold text-white mt-1">{direction.scores.overall}/100</p>
            <Badge variant={direction.qualityGate.passed ? "success" : "warning"} className="mt-2">
              {direction.qualityGate.passed ? "Passed quality gate" : `${direction.qualityGate.blockingReasons.length} issue(s)`}
            </Badge>
            {!direction.qualityGate.passed && direction.qualityGate.blockingReasons.length > 0 && (
              <ul className="mt-2 space-y-1">
                {direction.qualityGate.blockingReasons.map((reason: string, i: number) => (
                  <li key={i} className="text-xs text-amber-300/90">
                    {reason}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="p-5 col-span-2">
            <p className="text-xs text-muted uppercase tracking-wide mb-3">Detected scenes</p>
            <div className="flex flex-wrap gap-2">
              {story.beats.map((b: { id: string; purpose: string; headline: string }) => (
                <Badge key={b.id} variant="outline">
                  {b.purpose}: {b.headline.slice(0, 24)}
                  {b.headline.length > 24 ? "…" : ""}
                </Badge>
              ))}
            </div>
          </Card>
        </motion.div>
      )}

      <div className="flex justify-between">
        <Button variant="ghost" onClick={wizard.back}>
          Back
        </Button>
        <Button size="lg" onClick={wizard.next} disabled={job?.status !== "completed"}>
          Continue
        </Button>
      </div>
    </div>
  );
}
