import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { ProductionDiagnostics } from "@/lib/engineBridge/diagnostics";

export function EventsTab({ events }: Pick<ProductionDiagnostics, "events">) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Production events</CardTitle>
        <CardDescription>Real events emitted by `withProductionTracking` at each wrapped pipeline stage.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-1.5">
        {events.length === 0 && <p className="text-sm text-muted">No events recorded yet.</p>}
        {[...events].reverse().map((e, i) => (
          <div key={i} className="flex items-center justify-between rounded-lg border border-border/60 bg-background/40 px-3 py-2 text-[11px]">
            <span className="text-white">
              <Badge variant="outline">{e.name}</Badge> {e.stageName}
            </span>
            <span className="text-muted">{e.sourceEngine}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
