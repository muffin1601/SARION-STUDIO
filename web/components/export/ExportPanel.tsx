"use client";
import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/Select";
import { Progress } from "@/components/ui/Progress";
import { Badge } from "@/components/ui/Badge";
import { api } from "@/lib/api";
import { useToast } from "@/components/ui/Toast";
import { friendlyErrorMessage } from "@/lib/friendlyError";
import { formatBytes, formatDuration } from "@/lib/utils";
import { Download, Film } from "lucide-react";

/**
 * The one real Export implementation — codec/watermark options, stage-by-stage progress,
 * and a working Download link on completion. Used by both the new-project wizard's final
 * step and the Studio's Export button, so a returning creator sees the exact same surface
 * both times instead of two different-looking "Export" screens (the Studio's own Export
 * button previously had no download action at all — just a toast claiming the render was
 * "ready to download" with nothing to click).
 */
export function ExportPanel({
  projectId,
  onJobStateChange,
  onComplete,
}: {
  projectId: string;
  onJobStateChange?: (exporting: boolean) => void;
  onComplete?: () => void;
}) {
  const toast = useToast();
  const [codec, setCodec] = useState<"h264" | "h265">("h264");
  const [watermark, setWatermark] = useState("");
  const [jobId, setJobId] = useState<string | null>(null);

  const startMutation = useMutation({
    mutationFn: () => api.startExport(projectId, { codec, watermarkText: watermark || undefined }),
    onSuccess: ({ jobId: id }) => setJobId(id),
    onError: (err: Error) => toast.push({ title: "Couldn't start export", description: friendlyErrorMessage(err, err.message), variant: "error" }),
  });

  const statusQuery = useQuery({
    queryKey: ["exportStatus", projectId, jobId],
    queryFn: () => api.exportStatus(projectId, jobId!),
    enabled: !!jobId,
    refetchInterval: (query) => (query.state.data?.job.status === "running" || query.state.data?.job.status === "queued" ? 600 : false),
  });

  const job = statusQuery.data?.job;
  const renderStage = job?.stages.find((s) => s.name === "render");
  const record = job?.result as { id: string; durationSeconds: number; fileSizeBytes: number; exportTimeMs: number } | undefined;
  const exporting = job?.status === "running" || job?.status === "queued";

  useEffect(() => {
    onJobStateChange?.(exporting);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exporting]);

  useEffect(() => {
    if (job?.status === "completed") {
      toast.push({ title: "Render complete", description: "Your export is ready to download.", variant: "success" });
      onComplete?.();
    }
    if (job?.status === "failed") toast.push({ title: "Export failed", description: job.error, variant: "error" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job?.status]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label>Codec</Label>
          <Select value={codec} onValueChange={(v) => setCodec(v as never)}>
            <SelectTrigger className="mt-1.5">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="h264">H.264 (MP4)</SelectItem>
              <SelectItem value="h265">H.265 (MP4)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Watermark text (optional)</Label>
          <Input className="mt-1.5" placeholder="e.g. @yourhandle" value={watermark} onChange={(e) => setWatermark(e.target.value)} />
        </div>
      </div>

      {!jobId ? (
        <Button size="lg" onClick={() => startMutation.mutate()} disabled={startMutation.isPending}>
          <Film className="h-4 w-4" /> Export video
        </Button>
      ) : (
        <div className="space-y-3">
          {job?.stages.map((stage) => (
            <div key={stage.name} className="flex items-center gap-3">
              <span className="text-xs text-muted w-16 capitalize">{stage.name}</span>
              {stage.name === "render" ? (
                <Progress value={(renderStage?.progress ?? 0) * 100} className="flex-1" />
              ) : (
                <Progress value={stage.status === "completed" ? 100 : stage.status === "running" ? 50 : 0} className="flex-1" />
              )}
              <Badge variant={stage.status === "completed" ? "success" : stage.status === "failed" ? "danger" : "outline"}>{stage.status}</Badge>
            </div>
          ))}
        </div>
      )}

      {job?.status === "completed" && record && (
        <div className="rounded-xl border border-success/30 bg-success/5 p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-white">Export complete</p>
            <p className="text-xs text-muted mt-0.5">
              {formatDuration(record.durationSeconds)} · {formatBytes(record.fileSizeBytes)} · {(record.exportTimeMs / 1000).toFixed(1)}s render time
            </p>
          </div>
          <Button asChild size="sm">
            <a href={`/api/projects/${projectId}/renders/${record.id}/file`} download>
              <Download className="h-3.5 w-3.5" /> Download
            </a>
          </Button>
        </div>
      )}
    </div>
  );
}
