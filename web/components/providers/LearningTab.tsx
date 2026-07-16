import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import type { ProviderOverview } from "@/lib/engineBridge/providers";

export function LearningTab({ categoryPerformance }: Pick<ProviderOverview, "categoryPerformance">) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Learned per-category performance</CardTitle>
        <CardDescription>Which provider performs best for which content category — real, only populated once human reviews are recorded.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {categoryPerformance.length === 0 && <p className="text-sm text-muted">No review feedback recorded yet — approve/reject generations to build this up.</p>}
        {categoryPerformance.map((p, i) => (
          <div key={i} className="flex items-center justify-between rounded-lg border border-border/60 bg-background/40 px-3 py-2 text-xs">
            <span className="text-white">{p.providerId} · {p.category.replace(/_/g, " ")}</span>
            <span className="text-muted">avg {Math.round(p.avgScore)} · {Math.round(p.approvalRate * 100)}% approved · n={p.sampleSize}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
