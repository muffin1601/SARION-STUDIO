import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import type { ProviderOverview } from "@/lib/engineBridge/providers";

export function AnalyticsTab({ analytics }: Pick<ProviderOverview, "analytics">) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Production analytics</CardTitle>
        <CardDescription>Usage, cost, latency, retries, quality, cache hits, fallbacks, success rate — per provider, real.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {analytics.map((a) => (
          <div key={a.providerId} className="rounded-lg border border-border/60 bg-background/40 p-3 text-xs">
            <p className="text-white font-medium">{a.providerId}</p>
            <div className="grid grid-cols-4 gap-2 mt-2 text-muted">
              <span>Usage: {a.usageCount}</span>
              <span>Cost: {a.totalCost.toFixed(2)}</span>
              <span>Avg latency: {Math.round(a.avgLatencyMs)}ms</span>
              <span>Retries: {a.retries}</span>
              <span>Avg quality: {Math.round(a.avgQuality)}</span>
              <span>Cache hits: {a.cacheHits}</span>
              <span>Fallbacks: {a.fallbacksTriggered}</span>
              <span>Success: {Math.round(a.successRate * 100)}%</span>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
