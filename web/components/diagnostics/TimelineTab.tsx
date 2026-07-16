import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { ProductionDiagnostics } from "@/lib/engineBridge/diagnostics";

export function TimelineTab({ timeline }: Pick<ProductionDiagnostics, "timeline">) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Timeline</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {timeline.length === 0 && <p className="text-sm text-muted">No timeline entries for the current job yet.</p>}
        {timeline.map((entry, i) => (
          <div key={i} className="flex items-center justify-between rounded-lg border border-border/60 bg-background/40 px-3 py-2 text-xs">
            <span className="text-white">{entry.stage}</span>
            <div className="flex items-center gap-2 text-muted">
              {entry.message && <span>{entry.message}</span>}
              <Badge variant={entry.status === "completed" ? "success" : entry.status === "failed" ? "danger" : "outline"}>{entry.status}</Badge>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
