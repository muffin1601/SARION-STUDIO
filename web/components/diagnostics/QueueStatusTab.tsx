import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { ProductionDiagnostics } from "@/lib/engineBridge/diagnostics";

const STATUS_VARIANT: Record<string, "default" | "success" | "danger" | "warning" | "outline"> = {
  queued: "outline",
  running: "warning",
  succeeded: "success",
  failed: "danger",
  cancelled: "outline",
  retrying: "warning",
};

export function QueueStatusTab({ queue }: Pick<ProductionDiagnostics, "queue">) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Generation queue</CardTitle>
        <CardDescription>Reused from the Generation page (Phase 4) — same real data.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {queue.length === 0 && <p className="text-sm text-muted">Queue is empty.</p>}
        {queue.map((item) => (
          <div key={item.id} className="flex items-center justify-between rounded-lg border border-border/60 bg-background/40 px-3 py-2 text-xs">
            <span className="text-white truncate">{item.request.subject}</span>
            <Badge variant={STATUS_VARIANT[item.status] ?? "outline"}>{item.status}</Badge>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
