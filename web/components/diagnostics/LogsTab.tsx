import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { ProductionDiagnostics } from "@/lib/engineBridge/diagnostics";

const LEVEL_VARIANT: Record<string, "default" | "success" | "danger" | "warning" | "outline"> = {
  debug: "outline",
  info: "default",
  warn: "warning",
  error: "danger",
};

export function LogsTab({ logs }: Pick<ProductionDiagnostics, "logs">) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Structured logs</CardTitle>
        <CardDescription>{logs.length} entries — real JSONL log, one line per stage start/finish/error.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-1.5">
        {logs.length === 0 && <p className="text-sm text-muted">No logs recorded yet — run a pipeline stage.</p>}
        {[...logs].reverse().map((log, i) => (
          <div key={i} className="rounded-lg border border-border/60 bg-background/40 px-3 py-2 text-[11px]">
            <div className="flex items-center gap-2">
              <Badge variant={LEVEL_VARIANT[log.level] ?? "outline"}>{log.level}</Badge>
              <span className="text-white">{log.stage}</span>
              <span className="text-muted">{log.sourceEngine}</span>
              {log.durationMs !== undefined && <span className="text-muted">{log.durationMs}ms</span>}
            </div>
            <p className="text-muted mt-1">{log.message}</p>
            {log.warnings && log.warnings.length > 0 && <p className="text-amber-300 mt-0.5">{log.warnings.join(" ")}</p>}
            {log.errors && log.errors.length > 0 && <p className="text-danger mt-0.5">{log.errors.join(" ")}</p>}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
