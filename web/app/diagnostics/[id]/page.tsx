"use client";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { Skeleton } from "@/components/ui/Skeleton";
import { api } from "@/lib/api";
import { PipelineStatusTab } from "@/components/diagnostics/PipelineStatusTab";
import { TimelineTab } from "@/components/diagnostics/TimelineTab";
import { LogsTab } from "@/components/diagnostics/LogsTab";
import { EventsTab } from "@/components/diagnostics/EventsTab";
import { MetricsTab } from "@/components/diagnostics/MetricsTab";
import { ErrorsTab } from "@/components/diagnostics/ErrorsTab";
import { ProviderHealthTab } from "@/components/diagnostics/ProviderHealthTab";
import { QueueStatusTab } from "@/components/diagnostics/QueueStatusTab";
import { Activity } from "lucide-react";

/** Developer/QA-facing production diagnostics — read-only, data-table-first. Every value here
 * comes straight from real, already-persisted artifacts (jobs, logs, events, metrics, queue,
 * provider health) — nothing on this page is mocked or simulated. */
export default function DiagnosticsPage() {
  const { id } = useParams<{ id: string }>();
  const diagnosticsQuery = useQuery({ queryKey: ["diagnostics", id], queryFn: () => api.getDiagnostics(id), refetchInterval: 5000 });
  const data = diagnosticsQuery.data;

  return (
    <div className="max-w-6xl mx-auto px-8 py-10">
      <div className="mb-8">
        <h1 className="font-display text-2xl font-semibold text-white flex items-center gap-2">
          <Activity className="h-5 w-5 text-primary" /> Production Diagnostics
        </h1>
        <p className="text-muted text-sm mt-1">Internal pipeline observability — for developers and QA, not end users.</p>
      </div>

      {diagnosticsQuery.isLoading || !data ? (
        <Skeleton className="h-96" />
      ) : (
        <Tabs defaultValue="pipeline">
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="pipeline">Pipeline Status</TabsTrigger>
            <TabsTrigger value="timeline">Timeline</TabsTrigger>
            <TabsTrigger value="logs">Logs</TabsTrigger>
            <TabsTrigger value="events">Events</TabsTrigger>
            <TabsTrigger value="metrics">Metrics</TabsTrigger>
            <TabsTrigger value="errors">Errors</TabsTrigger>
            <TabsTrigger value="providers">Provider Health</TabsTrigger>
            <TabsTrigger value="queue">Queue Status</TabsTrigger>
          </TabsList>

          <TabsContent value="pipeline">
            <PipelineStatusTab jobs={data.jobs} currentStage={data.currentStage} />
          </TabsContent>
          <TabsContent value="timeline">
            <TimelineTab timeline={data.timeline} />
          </TabsContent>
          <TabsContent value="logs">
            <LogsTab logs={data.logs} />
          </TabsContent>
          <TabsContent value="events">
            <EventsTab events={data.events} />
          </TabsContent>
          <TabsContent value="metrics">
            <MetricsTab metrics={data.metrics} />
          </TabsContent>
          <TabsContent value="errors">
            <ErrorsTab errors={data.errors} />
          </TabsContent>
          <TabsContent value="providers">
            <ProviderHealthTab providerHealth={data.providerHealth} />
          </TabsContent>
          <TabsContent value="queue">
            <QueueStatusTab queue={data.queue} />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
