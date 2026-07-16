import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import type { ProviderOverview } from "@/lib/engineBridge/providers";

export function BenchmarkTab({ benchmarks }: Pick<ProviderOverview, "benchmarks">) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Provider benchmark</CardTitle>
        <CardDescription>Real rolling stats from this project&apos;s generation history — zero-attempt providers show all zeros, not fabricated numbers.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {benchmarks.map((b) => (
          <div key={b.providerId} className="grid grid-cols-5 gap-2 rounded-lg border border-border/60 bg-background/40 px-3 py-2 text-xs">
            <span className="text-white">{b.providerId}</span>
            <span className="text-muted">{b.attempts} attempts</span>
            <span className="text-muted">{Math.round(b.successRate * 100)}% success</span>
            <span className="text-muted">{Math.round(b.retryRate * 100)}% retry</span>
            <span className="text-muted">avg score {Math.round(b.avgScore)}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
