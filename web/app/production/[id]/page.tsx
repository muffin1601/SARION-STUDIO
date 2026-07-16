"use client";
import { useParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { DirectorTab } from "@/components/production/DirectorTab";
import { ShotsTab } from "@/components/production/ShotsTab";
import { CharactersTab } from "@/components/production/CharactersTab";
import { LocationsTab } from "@/components/production/LocationsTab";
import { CameraTab } from "@/components/production/CameraTab";
import { LightingTab } from "@/components/production/LightingTab";
import { VisualMemoryTab } from "@/components/production/VisualMemoryTab";
import { PromptPreviewTab } from "@/components/production/PromptPreviewTab";
import { ProductionReportTab } from "@/components/production/ProductionReportTab";
import { Sparkles, RefreshCw } from "lucide-react";

export default function ProductionIntelligencePage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const queryClient = useQueryClient();

  const blueprintQuery = useQuery({ queryKey: ["production", id], queryFn: () => api.getProductionBlueprint(id) });
  const visualMemoryQuery = useQuery({ queryKey: ["visual-memory", id], queryFn: () => api.getVisualMemory(id) });

  const generateMutation = useMutation({
    mutationFn: () => api.generateProductionBlueprint(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["production", id] });
      toast.push({ title: "Production blueprint generated", variant: "success" });
    },
    onError: (err: Error) => toast.push({ title: "Couldn't generate blueprint", description: err.message, variant: "error" }),
  });

  const blueprint = blueprintQuery.data?.blueprint ?? null;
  const visualMemory = visualMemoryQuery.data?.visualMemory ?? null;

  return (
    <div className="max-w-6xl mx-auto px-8 py-10">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" /> Production Intelligence
          </h1>
          <p className="text-muted text-sm mt-1">The AI Production Director&apos;s full blueprint — shots, characters, locations, camera, lighting, and prompts, before any frame renders.</p>
        </div>
        <Button onClick={() => generateMutation.mutate()} disabled={generateMutation.isPending}>
          {blueprint ? <RefreshCw className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
          {generateMutation.isPending ? "Directing…" : blueprint ? "Regenerate Blueprint" : "Generate Production Blueprint"}
        </Button>
      </div>

      {blueprintQuery.isLoading || visualMemoryQuery.isLoading ? (
        <Skeleton className="h-96" />
      ) : (
        <Tabs defaultValue="director">
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="director">Director</TabsTrigger>
            <TabsTrigger value="shots">Shots</TabsTrigger>
            <TabsTrigger value="characters">Characters</TabsTrigger>
            <TabsTrigger value="locations">Locations</TabsTrigger>
            <TabsTrigger value="camera">Camera</TabsTrigger>
            <TabsTrigger value="lighting">Lighting</TabsTrigger>
            <TabsTrigger value="visual-memory">Visual Memory</TabsTrigger>
            <TabsTrigger value="prompts">Prompt Preview</TabsTrigger>
            <TabsTrigger value="report">Production Report</TabsTrigger>
          </TabsList>

          <TabsContent value="director">
            <DirectorTab blueprint={blueprint} />
          </TabsContent>
          <TabsContent value="shots">
            <ShotsTab blueprint={blueprint} />
          </TabsContent>
          <TabsContent value="characters">
            <CharactersTab projectId={id} visualMemory={visualMemory} />
          </TabsContent>
          <TabsContent value="locations">
            <LocationsTab projectId={id} visualMemory={visualMemory} />
          </TabsContent>
          <TabsContent value="camera">
            <CameraTab blueprint={blueprint} />
          </TabsContent>
          <TabsContent value="lighting">
            <LightingTab blueprint={blueprint} />
          </TabsContent>
          <TabsContent value="visual-memory">
            <VisualMemoryTab projectId={id} visualMemory={visualMemory} />
          </TabsContent>
          <TabsContent value="prompts">
            <PromptPreviewTab blueprint={blueprint} />
          </TabsContent>
          <TabsContent value="report">
            <ProductionReportTab blueprint={blueprint} />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
