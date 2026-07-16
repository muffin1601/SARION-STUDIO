import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { ProductionBlueprint } from "@engine/director-ai/types";

export function DirectorTab({ blueprint }: { blueprint: ProductionBlueprint | null }) {
  if (!blueprint) return <p className="text-sm text-muted">No production blueprint yet — click &ldquo;Generate Production Blueprint&rdquo; above.</p>;
  const { direction } = blueprint;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Director Mode &amp; Quality Scores</CardTitle>
          <CardDescription>
            Mode &ldquo;{direction.meta.directorModeId}&rdquo; · Goal {direction.meta.goal} · Gate {direction.qualityGate.passed ? "passed" : "blocked"}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-4 gap-3">
          {Object.entries(direction.scores).map(([key, value]) => (
            <div key={key} className="rounded-lg border border-border/60 bg-background/40 p-3">
              <p className="text-[11px] text-muted capitalize">{key.replace(/([A-Z])/g, " $1")}</p>
              <p className="text-lg font-semibold text-white">{value}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Critique</CardTitle>
          <CardDescription>{direction.critique.length} finding(s) from the Video Critic.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {direction.critique.length === 0 && <p className="text-sm text-muted">No critique findings.</p>}
          {direction.critique.map((c, i) => (
            <div key={i} className="rounded-lg border border-border/60 bg-background/40 p-3 text-xs">
              <div className="flex items-center gap-2">
                <Badge variant={c.severity === "high" ? "danger" : c.severity === "medium" ? "warning" : "outline"}>{c.severity}</Badge>
                <span className="text-white">{c.category.replace(/_/g, " ")}</span>
              </div>
              <p className="text-muted mt-1">{c.message}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
