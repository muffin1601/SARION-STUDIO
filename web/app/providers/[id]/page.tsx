"use client";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { Skeleton } from "@/components/ui/Skeleton";
import { api } from "@/lib/api";
import { RegistryTab } from "@/components/providers/RegistryTab";
import { BenchmarkTab } from "@/components/providers/BenchmarkTab";
import { CostQuotaTab } from "@/components/providers/CostQuotaTab";
import { LearningTab } from "@/components/providers/LearningTab";
import { AnalyticsTab } from "@/components/providers/AnalyticsTab";
import { Network } from "lucide-react";

/** Multi-provider orchestration dashboard — every number here is computed from real,
 * already-persisted generation history/unified-asset/feedback data (Phases 4-5), not mocked. */
export default function ProvidersPage() {
  const { id } = useParams<{ id: string }>();
  const overviewQuery = useQuery({ queryKey: ["provider-overview", id], queryFn: () => api.getProviderOverview(id) });
  const data = overviewQuery.data;

  return (
    <div className="max-w-6xl mx-auto px-8 py-10">
      <div className="mb-8">
        <h1 className="font-display text-2xl font-semibold text-white flex items-center gap-2">
          <Network className="h-5 w-5 text-primary" /> Multi-Model Provider Orchestration
        </h1>
        <p className="text-muted text-sm mt-1">Registry, routing decisions, benchmarks, cost/quota, and learned per-category performance.</p>
      </div>

      {overviewQuery.isLoading || !data ? (
        <Skeleton className="h-96" />
      ) : (
        <Tabs defaultValue="registry">
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="registry">Registry</TabsTrigger>
            <TabsTrigger value="benchmark">Benchmark</TabsTrigger>
            <TabsTrigger value="cost">Cost &amp; Quota</TabsTrigger>
            <TabsTrigger value="learning">Learning</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>

          <TabsContent value="registry">
            <RegistryTab registry={data.registry} health={data.health} />
          </TabsContent>
          <TabsContent value="benchmark">
            <BenchmarkTab benchmarks={data.benchmarks} />
          </TabsContent>
          <TabsContent value="cost">
            <CostQuotaTab costs={data.costs} quota={data.quota} />
          </TabsContent>
          <TabsContent value="learning">
            <LearningTab categoryPerformance={data.categoryPerformance} />
          </TabsContent>
          <TabsContent value="analytics">
            <AnalyticsTab analytics={data.analytics} />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
