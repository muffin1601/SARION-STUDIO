import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { ProductionBlueprint } from "@engine/director-ai/types";

export function ShotsTab({ blueprint }: { blueprint: ProductionBlueprint | null }) {
  if (!blueprint) return <p className="text-sm text-muted">No production blueprint yet.</p>;
  const beatIds = Object.keys(blueprint.shotsByBeat);

  return (
    <div className="space-y-4">
      {beatIds.map((beatId, i) => {
        const shots = blueprint.shotsByBeat[beatId];
        return (
          <Card key={beatId}>
            <CardHeader>
              <CardTitle>Scene {i + 1}</CardTitle>
              <CardDescription>{shots.length} shot(s) covering this beat.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {shots.map((shot, si) => (
                <div key={shot.id} className="rounded-lg border border-border/60 bg-background/40 p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-white font-medium">
                      Shot {si + 1} · <Badge variant="outline">{shot.shotType.replace(/_/g, " ")}</Badge>
                    </p>
                    <span className="text-[11px] text-muted">
                      {shot.decision.action === "generate" ? "needs generation" : shot.decision.action.replace(/_/g, " ")}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted mt-1">
                    {shot.lensMm}mm · {shot.movement} · {shot.durationSeconds}s · {shot.emotion}
                  </p>
                  <p className="text-[11px] text-white/70 mt-1">{shot.composition}</p>
                  {(shot.characterNames.length > 0 || shot.environmentName) && (
                    <p className="text-[10px] text-muted mt-1">
                      {shot.characterNames.length > 0 && `Characters: ${shot.characterNames.join(", ")}`}
                      {shot.environmentName && ` · Location: ${shot.environmentName}`}
                    </p>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
