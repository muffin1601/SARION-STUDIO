"use client";
import type { Scene } from "@engine/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";
import { useEditorStore } from "@/lib/stores/editorStore";
import { useToast } from "@/components/ui/Toast";
import { useMotionDirective } from "./useMotionDirective";

interface QualityScores {
  overall: number;
  hook: number;
  retention: number;
  visualQuality: number;
  brandConsistency: number;
  thumbnailQuality: number;
}
interface CritiqueFinding {
  category: string;
  beatId?: string;
  severity: "low" | "medium" | "high";
  message: string;
  recommendation: string;
}
interface RevisionAction {
  beatId: string;
  field: "camera" | "motionIntensity" | "typography" | "asset" | "transition";
  from: string;
  to: string;
  reason: string;
}
export interface DirectionSummary {
  scores: QualityScores;
  qualityGate: { passed: boolean; blockingReasons: string[] };
  critique: CritiqueFinding[];
  latestRevisionActions: RevisionAction[];
}

const FONT_WEIGHT_BY_WORD: Record<string, number> = { black: 900, bold: 700, regular: 400 };

export function DirectorTab({ projectId, scene, direction }: { projectId: string; scene: Scene; direction: DirectionSummary | null }) {
  const applyConfig = useEditorStore((s) => s.applyConfig);
  const toast = useToast();
  const { patchCamera, patchMotion } = useMotionDirective(projectId, scene);

  if (!direction) {
    return <p className="text-xs text-muted">No direction.json for this project yet — run the Director step first.</p>;
  }

  const sceneActions = direction.latestRevisionActions.filter((a) => a.beatId === scene.id);
  const sceneCritique = direction.critique.filter((c) => !c.beatId || c.beatId === scene.id);

  async function apply(action: RevisionAction) {
    try {
      if (action.field === "camera") {
        patchCamera({ type: action.to as never });
      } else if (action.field === "motionIntensity") {
        patchMotion({ intensity: action.to as never });
      } else if (action.field === "typography") {
        const weight = FONT_WEIGHT_BY_WORD[action.to.toLowerCase()];
        const { config } = await api.updateCaptionStyle(projectId, weight ? { fontWeight: weight } : {});
        applyConfig(config);
      }
      toast.push({ variant: "success", title: `Applied: ${action.field} → ${action.to}` });
    } catch (err) {
      toast.push({ variant: "error", title: "Couldn't apply suggestion", description: err instanceof Error ? err.message : undefined });
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2">
        <ScoreTile label="Quality Score" value={direction.scores.overall} />
        <ScoreTile label="Hook Score" value={direction.scores.hook} />
        <ScoreTile label="Retention Prediction" value={direction.scores.retention} />
        <ScoreTile label="Visual Score" value={direction.scores.visualQuality} />
        <ScoreTile label="Brand Score" value={direction.scores.brandConsistency} />
        <ScoreTile label="Thumbnail Score" value={direction.scores.thumbnailQuality} />
      </div>

      <div>
        <Badge variant={direction.qualityGate.passed ? "success" : "warning"}>
          {direction.qualityGate.passed ? "Quality gate passed" : "Quality gate: needs revision"}
        </Badge>
        {!direction.qualityGate.passed && direction.qualityGate.blockingReasons.length > 0 && (
          <ul className="mt-2 space-y-1">
            {direction.qualityGate.blockingReasons.map((reason, i) => (
              <li key={i} className="text-xs text-amber-300/90 flex gap-1.5">
                <span aria-hidden="true">·</span>
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <p className="text-[11px] text-muted uppercase tracking-wide mb-2">Suggestions for this scene</p>
        {sceneCritique.length === 0 && sceneActions.length === 0 && <p className="text-xs text-muted">No findings for this scene.</p>}

        {sceneCritique.map((c, i) => (
          <div key={i} className="rounded-xl border border-border bg-surface p-3 text-xs mb-2">
            <div className="flex items-center justify-between">
              <span className="text-white/80">{c.category.replace(/_/g, " ")}</span>
              <Badge variant={c.severity === "high" ? "danger" : c.severity === "medium" ? "warning" : "outline"}>{c.severity}</Badge>
            </div>
            <p className="mt-1 text-muted">{c.message}</p>
            <p className="mt-1 text-white/60">{c.recommendation}</p>
          </div>
        ))}

        {sceneActions.map((a, i) => (
          <div key={i} className="rounded-xl border border-border bg-surface p-3 text-xs mb-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-white/80">
                {a.field}: {a.from} → {a.to}
              </p>
              <p className="text-muted mt-0.5">{a.reason}</p>
            </div>
            {a.field === "camera" || a.field === "motionIntensity" || a.field === "typography" ? (
              <Button size="sm" onClick={() => apply(a)}>
                Apply
              </Button>
            ) : (
              <span className="text-[10px] text-muted/60 shrink-0">apply via {a.field === "asset" ? "Assets" : "Properties"} tab</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function ScoreTile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-3">
      <p className="text-[10px] text-muted uppercase tracking-wide">{label}</p>
      <p className="text-lg font-display font-semibold text-white mt-0.5">{value}</p>
    </div>
  );
}
