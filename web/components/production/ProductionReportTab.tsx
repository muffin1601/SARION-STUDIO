import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { ProductionBlueprint } from "@engine/director-ai/types";

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg border border-border/60 bg-background/40 p-3">
      <p className="text-[11px] text-muted">{label}</p>
      <p className="text-lg font-semibold text-white">{value}</p>
    </div>
  );
}

export function ProductionReportTab({ blueprint }: { blueprint: ProductionBlueprint | null }) {
  if (!blueprint) return <p className="text-sm text-muted">No production blueprint yet.</p>;
  const { report, continuityFindings } = blueprint;
  const blocking = continuityFindings.filter((f) => f.blocking);

  return (
    <div className="space-y-4">
      {blocking.length > 0 && (
        <div className="rounded-xl border border-danger/30 bg-danger/5 p-4">
          <p className="text-xs font-medium text-danger">
            {blocking.length} blocking continuity finding{blocking.length === 1 ? "" : "s"} — resolve before this blueprint is production-ready.
          </p>
          <ul className="mt-2 space-y-1">
            {blocking.map((f, i) => (
              <li key={i} className="text-[11px] text-muted">
                {f.message} — {f.recommendation}
              </li>
            ))}
          </ul>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Director Review</CardTitle>
          <CardDescription>
            Production complexity: <Badge variant="outline">{report.productionComplexity}</Badge>
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-4 gap-3">
          <Metric label="Story Score" value={report.storyScore} />
          <Metric label="Shot Variety" value={report.shotVarietyScore} />
          <Metric label="Visual Consistency" value={report.visualConsistencyScore} />
          <Metric label="Character Consistency" value={report.characterConsistencyScore} />
          <Metric label="Lighting Consistency" value={report.lightingConsistencyScore} />
          <Metric label="Camera Variety" value={report.cameraVarietyScore} />
          <Metric label="Transition Variety" value={report.transitionVarietyScore} />
          <Metric label="Est. Viewer Retention" value={`${report.estimatedViewerRetention}%`} />
          <Metric label="Assets Required" value={report.assetsRequired} />
          <Metric label="Assets Missing" value={report.assetsMissing} />
          <Metric label="AI-Generated Shots" value={report.aiGeneratedShots} />
          <Metric label="Reused Shots" value={report.reusedShots} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>All continuity findings</CardTitle>
          <CardDescription>{report.totalFindingsCount} total, {report.blockingFindingsCount} blocking.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {continuityFindings.length === 0 && <p className="text-sm text-muted">No continuity issues found.</p>}
          {continuityFindings.map((f, i) => (
            <div key={i} className="rounded-lg border border-border/60 bg-background/40 p-3 text-xs">
              <div className="flex items-center gap-2">
                <Badge variant={f.blocking ? "danger" : f.severity === "medium" ? "warning" : "outline"}>{f.severity}</Badge>
                <span className="text-white">{f.category.replace(/_/g, " ")}</span>
                {f.blocking && <Badge variant="danger">blocking</Badge>}
              </div>
              <p className="text-muted mt-1">{f.message}</p>
              <p className="text-muted/70 mt-0.5">{f.recommendation}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
