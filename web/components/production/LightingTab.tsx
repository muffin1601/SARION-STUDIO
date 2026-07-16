import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { ProductionBlueprint } from "@engine/director-ai/types";

export function LightingTab({ blueprint }: { blueprint: ProductionBlueprint | null }) {
  if (!blueprint) return <p className="text-sm text-muted">No production blueprint yet.</p>;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Color script</CardTitle>
          <CardDescription>The video&apos;s grading arc, by act.</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center gap-3">
          {blueprint.colorScript.entries.map((entry, i) => (
            <div key={entry.actId} className="flex items-center gap-3">
              <div className="rounded-lg border border-border/60 bg-background/40 p-3">
                <p className="text-xs text-white capitalize">{entry.actName}</p>
                <p className="text-[11px] text-muted capitalize">{entry.phase}</p>
                <div className="flex gap-1 mt-2">
                  {entry.paletteHex.map((hex) => (
                    <div key={hex} className="h-5 w-5 rounded" style={{ background: hex }} title={hex} />
                  ))}
                </div>
              </div>
              {i < blueprint.colorScript.entries.length - 1 && <span className="text-muted">→</span>}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Lighting per scene</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {Object.entries(blueprint.shotsByBeat).map(([beatId, shots], i) => {
            const styles = [...new Set(shots.map((s) => s.lighting))];
            return (
              <div key={beatId} className="flex items-center justify-between rounded-lg border border-border/60 bg-background/40 px-3 py-2 text-xs">
                <span className="text-white">Scene {i + 1}</span>
                <div className="flex gap-1">
                  {styles.map((s) => (
                    <Badge key={s} variant="outline">{s.replace(/_/g, " ")}</Badge>
                  ))}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
