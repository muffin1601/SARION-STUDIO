import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import type { GenerationHistoryEntry, HistorySummary } from "@engine/generation-engine/GenerationHistory";

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg border border-border/60 bg-background/40 p-3">
      <p className="text-[11px] text-muted">{label}</p>
      <p className="text-lg font-semibold text-white">{value}</p>
    </div>
  );
}

export function HistoryTab({ history, summary }: { history: GenerationHistoryEntry[]; summary?: HistorySummary }) {
  return (
    <div className="space-y-4">
      {summary && (
        <Card>
          <CardHeader>
            <CardTitle>Production Review — generation summary</CardTitle>
            <CardDescription>Cost/time metrics await a real provider; cache and retry numbers are real today.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-4 gap-3">
            <Metric label="Total Attempts" value={summary.total} />
            <Metric label="Succeeded" value={summary.succeeded} />
            <Metric label="Failed" value={summary.failed} />
            <Metric label="Cache Hits" value={summary.cacheHits} />
            <Metric label="Cache Misses" value={summary.cacheMisses} />
            <Metric label="Total Retries" value={summary.totalRetries} />
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Full history</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1.5">
          {history.length === 0 && <p className="text-sm text-muted">No history yet.</p>}
          {history.map((entry, i) => (
            <div key={i} className="text-[11px] text-muted rounded-lg border border-border/60 bg-background/40 px-3 py-2">
              {entry.createdAt} · {entry.shotId} · {entry.status} · attempt {entry.attempt} · score {entry.score} · {entry.fromCache ? "cache hit" : "fresh"}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
