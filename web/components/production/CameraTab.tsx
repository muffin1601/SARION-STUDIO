import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import type { ProductionBlueprint } from "@engine/director-ai/types";

export function CameraTab({ blueprint }: { blueprint: ProductionBlueprint | null }) {
  if (!blueprint) return <p className="text-sm text-muted">No production blueprint yet.</p>;
  const allShots = Object.values(blueprint.shotsByBeat).flat();

  const shotTypeCounts = new Map<string, number>();
  const lensCounts = new Map<number, number>();
  allShots.forEach((s) => {
    shotTypeCounts.set(s.shotType, (shotTypeCounts.get(s.shotType) ?? 0) + 1);
    lensCounts.set(s.lensMm, (lensCounts.get(s.lensMm) ?? 0) + 1);
  });

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Shot type usage</CardTitle>
          <CardDescription>{allShots.length} total shots across {Object.keys(blueprint.shotsByBeat).length} scenes.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-3 gap-3">
          {[...shotTypeCounts.entries()].sort((a, b) => b[1] - a[1]).map(([type, count]) => (
            <div key={type} className="rounded-lg border border-border/60 bg-background/40 p-3 flex items-center justify-between">
              <span className="text-xs text-white capitalize">{type.replace(/_/g, " ")}</span>
              <span className="text-xs text-muted">{count}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Lens usage</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-3 gap-3">
          {[...lensCounts.entries()].sort((a, b) => a[0] - b[0]).map(([mm, count]) => (
            <div key={mm} className="rounded-lg border border-border/60 bg-background/40 p-3 flex items-center justify-between">
              <span className="text-xs text-white">{mm}mm</span>
              <span className="text-xs text-muted">{count}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
