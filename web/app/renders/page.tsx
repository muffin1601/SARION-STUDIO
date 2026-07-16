"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { api } from "@/lib/api";
import { formatBytes, formatDuration, formatRelativeTime } from "@/lib/utils";
import { Download } from "lucide-react";

export default function RendersPage() {
  const rendersQuery = useQuery({ queryKey: ["renders"], queryFn: api.listRenders });
  const renders = rendersQuery.data?.renders ?? [];

  return (
    <div className="max-w-5xl mx-auto px-8 py-10">
      <h1 className="font-display text-2xl font-semibold text-white mb-8">Render History</h1>

      {rendersQuery.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      ) : renders.length === 0 ? (
        <Card className="p-10 text-center text-muted">No renders yet — export a project to see it here.</Card>
      ) : (
        <div className="space-y-3">
          {renders.map((r) => (
            <Card key={r.id} className="p-4 flex items-center justify-between">
              <div className="min-w-0">
                <Link href={`/projects/${r.projectId}`} className="text-sm text-white hover:text-primary">
                  {r.projectName}
                </Link>
                <p className="text-xs text-muted mt-1">
                  {formatDuration(r.durationSeconds)} · {r.resolution} · {r.fps}fps · {formatBytes(r.fileSizeBytes)} · exported in{" "}
                  {(r.exportTimeMs / 1000).toFixed(1)}s · {formatRelativeTime(r.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {r.qualityScore !== undefined && <Badge variant={r.qualityScore >= 90 ? "success" : "warning"}>{r.qualityScore}/100</Badge>}
                <Button asChild size="sm" variant="outline">
                  <a href={`/api/projects/${r.projectId}/renders/${r.id}/file`} download>
                    <Download className="h-3.5 w-3.5" />
                  </a>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
