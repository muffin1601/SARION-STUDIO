import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { ProviderOverview } from "@/lib/engineBridge/providers";

export function CostQuotaTab({ costs, quota }: Pick<ProviderOverview, "costs" | "quota">) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Cost by provider</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {costs.length === 0 && <p className="text-sm text-muted">No costs recorded yet.</p>}
          {costs.map((c) => (
            <div key={c.providerId} className="flex items-center justify-between rounded-lg border border-border/60 bg-background/40 px-3 py-2 text-xs">
              <span className="text-white">{c.providerId}</span>
              <span className="text-muted">{c.assetCount} asset(s) · {c.totalCost.toFixed(2)}</span>
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Quota status</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {quota.map((q) => (
            <div key={q.providerId} className="flex items-center justify-between rounded-lg border border-border/60 bg-background/40 px-3 py-2 text-xs">
              <span className="text-white">{q.providerId}</span>
              <div className="flex items-center gap-2">
                <span className="text-muted">{q.usedToday} used today{q.dailyLimit ? ` / ${q.dailyLimit}` : " (unlimited/unknown)"}</span>
                {q.exhausted && <Badge variant="danger">exhausted</Badge>}
                {!q.exhausted && q.nearLimit && <Badge variant="warning">near limit</Badge>}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
