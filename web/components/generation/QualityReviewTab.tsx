import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { GenerationHistoryEntry } from "@engine/generation-engine/GenerationHistory";

export function QualityReviewTab({ history }: { history: GenerationHistoryEntry[] }) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Quality scores</CardTitle>
          <CardDescription>
            Scored on request completeness and character/environment/brand consistency — not visual quality (hands/faces/artifacts), since no
            generated image exists to evaluate without a real provider configured.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {history.length === 0 && <p className="text-sm text-muted">No generation attempts recorded yet.</p>}
          {history.map((entry, i) => (
            <div key={i} className="flex items-center justify-between rounded-lg border border-border/60 bg-background/40 px-3 py-2 text-xs">
              <span className="text-white">{entry.shotId}</span>
              <div className="flex items-center gap-2">
                <span className="text-muted">score {entry.score}</span>
                <Badge variant={entry.status === "ok" ? "success" : "danger"}>{entry.status}</Badge>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
