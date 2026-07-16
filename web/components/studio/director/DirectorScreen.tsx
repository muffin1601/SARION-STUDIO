"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Play, RefreshCw, Loader2, Check, X } from "lucide-react";
import type { Scene } from "@engine/types";
import type { CopilotAction, CopilotPlan } from "@engine/copilot/types";
import { api } from "@/lib/api";
import { sendCopilotPromptForPlan } from "@/lib/copilotPlan";
import { useEditorStore } from "@/lib/stores/editorStore";
import { useToast } from "@/components/ui/Toast";
import { friendlyErrorMessage } from "@/lib/friendlyError";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { PlanPreviewCard } from "@/components/studio/copilot/PlanPreviewCard";
import styles from "./DirectorScreen.module.css";

/**
 * The default right-panel view (Advanced Mode off) — per-scene AI reasoning grounded in
 * real story.json/direction.json data, plus a Regenerate action that reuses the exact same
 * Copilot pipeline (GeminiClient -> ActionPlanner -> copilotExecutor) the chat panel and
 * every other mutation path already goes through. Never edits keyframes directly.
 */
export function DirectorScreen({ projectId, scene }: { projectId: string; scene: Scene }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const applyConfig = useEditorStore((s) => s.applyConfig);
  const selectScene = useEditorStore((s) => s.selectScene);
  const setCurrentFrame = useEditorStore((s) => s.setCurrentFrame);
  const setIsPlaying = useEditorStore((s) => s.setIsPlaying);

  const [plan, setPlan] = useState<CopilotPlan | null>(null);
  const [accepted, setAccepted] = useState<Set<number>>(new Set());
  const [regenerating, setRegenerating] = useState(false);
  const [applying, setApplying] = useState(false);

  const dataQuery = useQuery({
    queryKey: ["director-screen", projectId, scene.id],
    queryFn: () => api.getDirectorScreen(projectId, scene.id),
  });

  const reasoningMutation = useMutation({
    mutationFn: () => api.generateDirectorReasoning(projectId, scene.id),
  });

  const textLayer = scene.layers.find((l) => l.type === "text" && l.animation?.enter);

  function handlePreview() {
    selectScene(scene.id);
    setCurrentFrame(scene.startFrame);
    setIsPlaying(true);
  }

  async function handleRegenerate() {
    setRegenerating(true);
    setPlan(null);
    try {
      const data = await sendCopilotPromptForPlan(projectId, {
        prompt: `Regenerate the camera, motion, and pacing for the scene "${scene.headline}" to improve retention.`,
        selectedSceneId: scene.id,
      });
      if (data.actions.length === 0) {
        toast.push({ variant: "info", title: "No changes proposed", description: data.reasoning });
      } else {
        setPlan(data);
        setAccepted(new Set(data.actions.map((_, i) => i)));
      }
    } catch (err) {
      toast.push({ variant: "error", title: "Regenerate failed", description: friendlyErrorMessage(err) });
    } finally {
      setRegenerating(false);
    }
  }

  async function applySelected() {
    if (!plan) return;
    const selected: CopilotAction[] = plan.actions.filter((_, i) => accepted.has(i));
    if (selected.length === 0) {
      setPlan(null);
      return;
    }
    setApplying(true);
    try {
      const { config, executed } = await api.copilotApply(projectId, selected);
      applyConfig(config);
      const failed = executed.filter((e) => !e.ok);
      toast.push(
        failed.length > 0
          ? { variant: "error", title: `${failed.length} action(s) failed`, description: failed[0].error }
          : { variant: "success", title: "Scene regenerated" }
      );
      queryClient.invalidateQueries({ queryKey: ["director-screen", projectId, scene.id] });
    } catch (err) {
      toast.push({ variant: "error", title: "Couldn't apply changes", description: err instanceof Error ? err.message : undefined });
    } finally {
      setApplying(false);
      setPlan(null);
    }
  }

  const data = dataQuery.data?.scene;

  return (
    <div className={styles.root}>
      <div className={styles.header}>
        <p className={styles.headline}>&ldquo;{scene.headline}&rdquo;</p>
        <div className={styles.roleBadgeRow}>
          <Badge variant="outline">{scene.role}</Badge>
        </div>
      </div>

      <div className={styles.body}>
        <div className={styles.field}>
          <span className={styles.fieldLabel}>Narration</span>
          <p className={styles.fieldValue}>{scene.transcriptText}</p>
        </div>

        <div className={styles.field}>
          <span className={styles.fieldLabel}>Retention score</span>
          <div className={styles.scoreRow}>
            <div className={styles.scoreCircle}>{data ? Math.round(data.attentionScore) : "—"}</div>
            {data?.predictedDrop && <Badge variant="warning">Predicted drop here</Badge>}
          </div>
        </div>

        <div className={styles.field}>
          <span className={styles.fieldLabel}>Camera movement</span>
          <p className={styles.fieldValue}>{data ? `${data.cameraType} · ${data.cameraSpeed}` : "—"}</p>
        </div>

        <div className={styles.field}>
          <span className={styles.fieldLabel}>Motion intensity</span>
          <p className={styles.fieldValue}>{data?.motionIntensity ?? "—"}</p>
        </div>

        <div className={styles.field}>
          <span className={styles.fieldLabel}>Emotion</span>
          <p className={styles.fieldValue}>
            {data?.dominantEmotion ?? "—"} {data ? `(intensity ${data.intensity})` : ""}
          </p>
        </div>

        <div className={styles.field}>
          <span className={styles.fieldLabel}>Text animation</span>
          <p className={styles.fieldValue}>{textLayer?.animation?.enter ?? "none set"}</p>
        </div>

        <div className={styles.field}>
          <span className={styles.fieldLabel}>Assets used</span>
          <div className={styles.assetChips}>
            {data && data.assetNames.length > 0 ? (
              data.assetNames.map((name) => <Badge key={name}>{name}</Badge>)
            ) : (
              <span className={styles.fieldValue}>None resolved yet</span>
            )}
          </div>
        </div>

        <div className={styles.field}>
          <span className={styles.fieldLabel}>Why these choices</span>
          {reasoningMutation.data ? (
            <div className={styles.reasoningBox}>{reasoningMutation.data.reasoning}</div>
          ) : reasoningMutation.isPending ? (
            <div>
              <div className={styles.skeleton} style={{ width: "100%" }} />
              <div className={styles.skeleton} style={{ width: "80%" }} />
              <div className={styles.skeleton} style={{ width: "60%" }} />
            </div>
          ) : (
            <Button size="sm" variant="secondary" onClick={() => reasoningMutation.mutate()} disabled={!data}>
              Explain this scene
            </Button>
          )}
          {reasoningMutation.isError && (
            <p style={{ color: "var(--accent-danger)", fontSize: "var(--text-xs)" }}>
              {friendlyErrorMessage(reasoningMutation.error)}
            </p>
          )}
        </div>

        {plan && (
          <div className={styles.field}>
            <span className={styles.fieldLabel}>Proposed changes ({plan.actions.length})</span>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {plan.actions.map((action, i) => (
                <PlanPreviewCard
                  key={i}
                  action={action}
                  checked={accepted.has(i)}
                  onToggle={(checked) =>
                    setAccepted((prev) => {
                      const next = new Set(prev);
                      if (checked) next.add(i);
                      else next.delete(i);
                      return next;
                    })
                  }
                />
              ))}
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <Button size="sm" onClick={applySelected} disabled={applying}>
                {applying ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />} Apply
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setPlan(null)} disabled={applying}>
                <X className="h-3 w-3" /> Reject
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className={styles.footer}>
        <Button size="sm" variant="secondary" onClick={handlePreview}>
          <Play className="h-3.5 w-3.5" /> Preview
        </Button>
        <Button size="sm" onClick={handleRegenerate} disabled={regenerating}>
          {regenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Regenerate
        </Button>
      </div>
    </div>
  );
}
