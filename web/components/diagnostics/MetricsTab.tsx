import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import type { ProductionDiagnostics } from "@/lib/engineBridge/diagnostics";

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg border border-border/60 bg-background/40 p-3">
      <p className="text-[11px] text-muted">{label}</p>
      <p className="text-lg font-semibold text-white">{value}</p>
    </div>
  );
}

function pct(n: number): string {
  return `${Math.round(n * 100)}%`;
}

export function MetricsTab({ metrics }: Pick<ProductionDiagnostics, "metrics">) {
  if (!metrics) return <p className="text-sm text-muted">No metrics recorded yet.</p>;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Production metrics</CardTitle>
        <CardDescription>Computed from real Job/GenerationHistory/ProductionReport data. Render FPS/memory/CPU stay blank — nothing in this codebase measures them yet.</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-4 gap-3">
        <Metric label="Planning Time" value={`${metrics.planningTimeMs}ms`} />
        <Metric label="Composition Time" value={`${metrics.compositionTimeMs}ms`} />
        <Metric label="Render Time" value={`${metrics.renderTimeMs}ms`} />
        <Metric label="Cache Hit Rate" value={pct(metrics.cacheHitRate)} />
        <Metric label="Reuse Rate" value={pct(metrics.reuseRate)} />
        <Metric label="Generation Success Rate" value={pct(metrics.generationSuccessRate)} />
        <Metric label="Retry Rate" value={pct(metrics.retryRate)} />
        <Metric label="Asset Count" value={metrics.assetCount} />
        <Metric label="Shot Count" value={metrics.shotCount} />
        <Metric label="Render FPS" value={metrics.renderFps ?? "—"} />
        <Metric label="Memory Usage" value={metrics.memoryUsageMb ?? "—"} />
        <Metric label="CPU Usage" value={metrics.cpuUsagePercent ?? "—"} />
      </CardContent>
    </Card>
  );
}
