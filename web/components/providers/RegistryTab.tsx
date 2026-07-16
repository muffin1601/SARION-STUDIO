import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { ProviderOverview } from "@/lib/engineBridge/providers";

const STATUS_VARIANT: Record<string, "default" | "success" | "danger" | "warning" | "outline"> = {
  available: "success",
  unavailable: "outline",
  slow: "warning",
  quota_exceeded: "danger",
  auth_failed: "danger",
  rate_limited: "warning",
};

export function RegistryTab({ registry, health }: Pick<ProviderOverview, "registry" | "health">) {
  const healthById = new Map(health.map((h) => [h.adapterId, h]));
  return (
    <div className="space-y-3">
      {registry.map((p) => {
        const h = healthById.get(p.id);
        return (
          <Card key={p.id}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>
                    {p.name} {p.isRealExecution && <Badge variant="outline">real, non-AI local fallback</Badge>}
                  </CardTitle>
                  <CardDescription>{p.capabilities.join(", ")}</CardDescription>
                </div>
                <Badge variant={STATUS_VARIANT[h?.status ?? "unavailable"]}>{h?.status ?? "unavailable"}</Badge>
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-4 gap-3 text-xs text-muted">
              <span>Quality: {p.qualityScore}</span>
              <span>Cost/unit: {p.costPerUnit}</span>
              <span>Avg latency: {p.avgLatencyMs}ms</span>
              <span>Max res: {p.maxResolution}</span>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
