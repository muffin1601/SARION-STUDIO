import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { ProductionDiagnostics } from "@/lib/engineBridge/diagnostics";

const STATUS_VARIANT: Record<string, "default" | "success" | "danger" | "warning" | "outline"> = {
  available: "success",
  unavailable: "outline",
  slow: "warning",
  quota_exceeded: "danger",
  auth_failed: "danger",
  rate_limited: "warning",
};

export function ProviderHealthTab({ providerHealth }: Pick<ProductionDiagnostics, "providerHealth">) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Provider health</CardTitle>
        <CardDescription>Real, evidence-based status computed from this project&apos;s actual generation history — not a hardcoded flag.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {providerHealth.map((p) => (
          <div key={p.adapterId} className="flex items-center justify-between rounded-lg border border-border/60 bg-background/40 px-3 py-2 text-xs">
            <span className="text-white">{p.adapterId}</span>
            <div className="flex items-center gap-2">
              <span className="text-muted">{p.recentFailures}/{p.recentAttempts} recent failures</span>
              <Badge variant={STATUS_VARIANT[p.status] ?? "outline"}>{p.status.replace(/_/g, " ")}</Badge>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
