"use client";
import { useParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { QueueTab } from "@/components/generation/QueueTab";
import { GeneratedAssetsTab } from "@/components/generation/GeneratedAssetsTab";
import { QualityReviewTab } from "@/components/generation/QualityReviewTab";
import { VisualMemoryLockTab } from "@/components/generation/VisualMemoryLockTab";
import { CacheTab } from "@/components/generation/CacheTab";
import { ProvidersTab } from "@/components/generation/ProvidersTab";
import { HistoryTab } from "@/components/generation/HistoryTab";
import { SettingsTab } from "@/components/generation/SettingsTab";
import { Cpu, Play } from "lucide-react";

export default function GenerationPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const queryClient = useQueryClient();

  const generationQuery = useQuery({ queryKey: ["generation", id], queryFn: () => api.getGeneration(id) });
  const visualMemoryQuery = useQuery({ queryKey: ["visual-memory", id], queryFn: () => api.getVisualMemory(id) });

  const runMutation = useMutation({
    mutationFn: () => api.runGeneration(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["generation", id] });
      const failed = res.queue.filter((q) => q.status === "failed").length;
      toast.push({
        title: "Generation run complete",
        description: failed > 0 ? `${failed} item(s) need a real provider — see the Providers tab.` : undefined,
        variant: failed > 0 ? "info" : "success",
      });
    },
    onError: (err: Error) => toast.push({ title: "Couldn't run generation", description: err.message, variant: "error" }),
  });

  const data = generationQuery.data;
  const visualMemory = visualMemoryQuery.data?.visualMemory ?? null;

  return (
    <div className="max-w-6xl mx-auto px-8 py-10">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white flex items-center gap-2">
            <Cpu className="h-5 w-5 text-primary" /> AI Generation Layer
          </h1>
          <p className="text-muted text-sm mt-1">Reuses uploaded and previously generated assets automatically, and generates only what&apos;s missing.</p>
        </div>
        <Button onClick={() => runMutation.mutate()} disabled={runMutation.isPending}>
          <Play className="h-3.5 w-3.5" /> {runMutation.isPending ? "Running…" : "Run Generation"}
        </Button>
      </div>

      {generationQuery.isLoading ? (
        <Skeleton className="h-96" />
      ) : (
        <Tabs defaultValue="queue">
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="queue">Queue</TabsTrigger>
            <TabsTrigger value="assets">Generated Assets</TabsTrigger>
            <TabsTrigger value="quality">Quality Review</TabsTrigger>
            <TabsTrigger value="visual-memory">Visual Memory</TabsTrigger>
            <TabsTrigger value="cache">Cache</TabsTrigger>
            <TabsTrigger value="providers">Providers</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>

          <TabsContent value="queue">
            <QueueTab projectId={id} queue={data?.queue ?? []} />
          </TabsContent>
          <TabsContent value="assets">
            <GeneratedAssetsTab queue={data?.queue ?? []} />
          </TabsContent>
          <TabsContent value="quality">
            <QualityReviewTab history={data?.history ?? []} />
          </TabsContent>
          <TabsContent value="visual-memory">
            <VisualMemoryLockTab projectId={id} visualMemory={visualMemory} />
          </TabsContent>
          <TabsContent value="cache">
            <CacheTab cache={data?.cache ?? {}} />
          </TabsContent>
          <TabsContent value="providers">
            <ProvidersTab />
          </TabsContent>
          <TabsContent value="history">
            <HistoryTab history={data?.history ?? []} summary={data?.summary} />
          </TabsContent>
          <TabsContent value="settings">
            <SettingsTab />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
