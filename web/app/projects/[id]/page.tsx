"use client";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { SceneTimeline } from "@/components/project/SceneTimeline";
import { PreviewPlayer } from "@/components/remotion/PreviewPlayer";
import { ProductionDashboard } from "@/components/dashboard/ProductionDashboard";
import { api } from "@/lib/api";
import { formatBytes, formatDuration, formatRelativeTime } from "@/lib/utils";
import { Download, ExternalLink } from "lucide-react";

export default function ProjectPage() {
  const { id } = useParams<{ id: string }>();
  const projectQuery = useQuery({ queryKey: ["project", id], queryFn: () => api.getProject(id) });
  const previewQuery = useQuery({ queryKey: ["preview", id], queryFn: () => api.getPreview(id), retry: false, enabled: !!projectQuery.data?.hasConfig });
  const rendersQuery = useQuery({ queryKey: ["renders"], queryFn: api.listRenders });
  const assetsQuery = useQuery({ queryKey: ["assets", id], queryFn: () => api.getAssets(id), enabled: !!projectQuery.data?.hasStory });

  if (projectQuery.isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-8 py-10 space-y-4">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const data = projectQuery.data;
  if (!data) return null;

  const { project, storySummary, directionSummary } = data;
  const projectRenders = (rendersQuery.data?.renders ?? []).filter((r: any) => r.projectId === id);

  return (
    <div className="max-w-5xl mx-auto px-8 py-10">
      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white">{project.projectName}</h1>
          <p className="text-sm text-muted mt-1">
            {project.format} · {project.platform} · {project.themeId} theme · updated {formatRelativeTime(project.updatedAt)}
          </p>
        </div>
        {directionSummary && (
          <Badge variant={directionSummary.qualityGate.passed ? "success" : "warning"} className="text-sm px-3 py-1.5">
            {directionSummary.scores.overall}/100
          </Badge>
        )}
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="story">Story</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="preview">Preview</TabsTrigger>
          <TabsTrigger value="exports">Exports</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <ProductionDashboard
            projectId={id}
            projectName={project.projectName}
            platform={project.platform}
            hasScript={!!data.script}
            hasVoice={!!project.voiceoverFile}
            hasStory={data.hasStory}
            hasDirection={data.hasDirection}
            hasConfig={data.hasConfig}
            storyBeats={storySummary?.beats ?? []}
            directionBeats={directionSummary?.beats}
            scores={directionSummary?.scores}
            qualityGatePassed={directionSummary?.qualityGate?.passed}
            critique={directionSummary?.critique ?? []}
            latestRevisionActions={directionSummary?.latestRevisionActions ?? []}
            assetBeats={assetsQuery.data?.beats}
            config={previewQuery.data?.config ?? null}
            renderCount={projectRenders.length}
          />
        </TabsContent>

        <TabsContent value="story">
          {storySummary ? (
            <div className="space-y-3">
              {storySummary.beats.map((b: any) => (
                <Card key={b.id} className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-sm text-white">{b.headline}</p>
                    <p className="text-xs text-muted mt-0.5">
                      {b.start.toFixed(1)}s – {b.end.toFixed(1)}s
                    </p>
                  </div>
                  <Badge variant="outline">{b.purpose}</Badge>
                </Card>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">No story yet — run analysis from the wizard.</p>
          )}
        </TabsContent>

        <TabsContent value="timeline">{storySummary ? <SceneTimeline beats={storySummary.beats} /> : <p className="text-sm text-muted">No timeline yet.</p>}</TabsContent>

        <TabsContent value="preview">
          {previewQuery.data ? (
            <PreviewPlayer config={previewQuery.data.config} transcriptWords={previewQuery.data.transcriptWords} />
          ) : (
            <p className="text-sm text-muted">Build the project config from the wizard&apos;s Preview step first.</p>
          )}
        </TabsContent>

        <TabsContent value="exports">
          {projectRenders.length === 0 ? (
            <p className="text-sm text-muted">No exports yet.</p>
          ) : (
            <div className="space-y-3">
              {projectRenders.map((r: any) => (
                <Card key={r.id} className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-sm text-white">
                      {formatDuration(r.durationSeconds)} · {r.resolution} · {formatBytes(r.fileSizeBytes)}
                    </p>
                    <p className="text-xs text-muted mt-0.5">
                      {formatRelativeTime(r.createdAt)} · exported in {(r.exportTimeMs / 1000).toFixed(1)}s
                      {r.qualityScore !== undefined && ` · score ${r.qualityScore}`}
                    </p>
                  </div>
                  <Button asChild size="sm" variant="outline">
                    <a href={`/api/projects/${id}/renders/${r.id}/file`} download>
                      <Download className="h-3.5 w-3.5" />
                    </a>
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
