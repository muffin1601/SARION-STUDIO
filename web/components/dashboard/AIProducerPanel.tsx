"use client";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Sparkles, Check, Eye, X } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import styles from "./ProductionDashboard.module.css";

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
interface Scores {
  hook: number;
  retention: number;
  visualQuality: number;
  brandConsistency: number;
}

const GOOD_NEWS_THRESHOLD = 85;
const FONT_WEIGHT_BY_WORD: Record<string, number> = { black: 900, bold: 700, regular: 400 };

export function AIProducerPanel({
  projectId,
  scores,
  critique,
  revisionActions,
}: {
  projectId: string;
  scores: Scores | undefined;
  critique: CritiqueFinding[];
  revisionActions: RevisionAction[];
}) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [dismissed, setDismissed] = useState<Set<number>>(new Set());

  const applyMutation = useMutation({
    mutationFn: async (action: RevisionAction) => {
      if (action.field === "camera" || action.field === "motionIntensity") {
        // These require the scene's full motionDirective, which this page doesn't hold in
        // editor state (that lives in the Studio). Route there to apply via the exact same
        // real mapping `DirectorTab` already uses on a live-editable scene.
        return null;
      }
      if (action.field === "typography") {
        const weight = FONT_WEIGHT_BY_WORD[action.to.toLowerCase()];
        return api.updateCaptionStyle(projectId, weight ? { fontWeight: weight } : {});
      }
      return null;
    },
    onSuccess: () => {
      toast.push({ variant: "success", title: "Suggestion applied" });
      queryClient.invalidateQueries({ queryKey: ["project", projectId] });
    },
    onError: (err: Error) => toast.push({ variant: "error", title: "Couldn't apply", description: err.message }),
  });

  const goodNews: string[] = [];
  if (scores) {
    if (scores.hook >= GOOD_NEWS_THRESHOLD) goodNews.push("The hook is strong.");
    if (scores.retention >= GOOD_NEWS_THRESHOLD) goodNews.push("Retention is holding up well throughout.");
    if (scores.visualQuality >= GOOD_NEWS_THRESHOLD) goodNews.push("Visual quality is well above average.");
    if (scores.brandConsistency >= GOOD_NEWS_THRESHOLD) goodNews.push("Brand consistency looks solid.");
  }

  const visibleCritique = critique.filter((_, i) => !dismissed.has(i));

  return (
    <div className={styles.card}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Sparkles size={16} color="var(--accent-primary)" />
        <p className={styles.cardTitle}>AI Producer</p>
      </div>

      {goodNews.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <p className={styles.cardSubtitle}>Good news</p>
          {goodNews.map((g, i) => (
            <p key={i} style={{ fontSize: "var(--text-sm)", color: "var(--accent-success)", marginTop: 4 }}>
              {g}
            </p>
          ))}
        </div>
      )}

      <div style={{ marginTop: 12 }}>
        <p className={styles.cardSubtitle}>Suggestions</p>
        {visibleCritique.length === 0 ? (
          <p style={{ fontSize: "var(--text-sm)", color: "var(--text-tertiary)", marginTop: 6 }}>No open suggestions right now.</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
            {critique.map((finding, i) => {
              if (dismissed.has(i)) return null;
              const relatedAction = revisionActions.find((a) => a.beatId === finding.beatId);
              const canApply = relatedAction && (relatedAction.field === "typography");
              return (
                <div key={i} style={{ border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-md)", padding: 10 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span style={{ fontSize: "var(--text-sm)", color: "var(--text-primary)" }}>{finding.message}</span>
                    <Badge variant={finding.severity === "high" ? "danger" : finding.severity === "medium" ? "warning" : "outline"}>
                      {finding.severity}
                    </Badge>
                  </div>
                  <p style={{ fontSize: "var(--text-xs)", color: "var(--text-tertiary)", marginTop: 4 }}>{finding.recommendation}</p>
                  <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                    {canApply && (
                      <Button size="sm" onClick={() => applyMutation.mutate(relatedAction!)} disabled={applyMutation.isPending}>
                        <Check className="h-3 w-3" /> Apply
                      </Button>
                    )}
                    <Button asChild size="sm" variant="secondary">
                      <a href={`/studio/${projectId}`}>
                        <Eye className="h-3 w-3" /> Review
                      </a>
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setDismissed((prev) => new Set(prev).add(i))}>
                      <X className="h-3 w-3" /> Ignore
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
