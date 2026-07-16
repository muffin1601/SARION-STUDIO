"use client";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

const PURPOSE_COLOR: Record<string, string> = {
  hook: "bg-danger/60",
  problem: "bg-amber-500/60",
  why: "bg-primary/50",
  proof: "bg-accent/60",
  demo: "bg-primary/60",
  comparison: "bg-purple-500/60",
  result: "bg-success/50",
  cta: "bg-success/70",
};

/** Read-only timeline visualization — real scene data, real durations, not a drag/resize editor. */
export function SceneTimeline({ beats }: { beats: Array<{ id: string; purpose: string; headline: string; start: number; end: number }> }) {
  if (beats.length === 0) return null;
  const total = beats[beats.length - 1].end;

  return (
    <Card className="p-5">
      <p className="text-xs text-muted uppercase tracking-wide mb-3">Timeline</p>
      <div className="relative h-12 rounded-lg overflow-hidden flex">
        {beats.map((beat) => {
          const widthPercent = ((beat.end - beat.start) / total) * 100;
          return (
            <div
              key={beat.id}
              className={`h-full border-r border-black/30 ${PURPOSE_COLOR[beat.purpose] ?? "bg-white/20"} flex items-center justify-center overflow-hidden group relative`}
              style={{ width: `${widthPercent}%` }}
              title={`${beat.headline} (${beat.start.toFixed(1)}s–${beat.end.toFixed(1)}s)`}
            >
              <span className="text-[10px] text-white/90 px-1 truncate">{beat.purpose}</span>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-2 mt-3">
        {beats.map((b) => (
          <Badge key={b.id} variant="outline">
            {b.start.toFixed(1)}s–{b.end.toFixed(1)}s · {b.headline.slice(0, 20)}
            {b.headline.length > 20 ? "…" : ""}
          </Badge>
        ))}
      </div>
    </Card>
  );
}
