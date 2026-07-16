"use client";
import { useState } from "react";
import type { ProjectConfig, SceneRole } from "@engine/types";
import { Play, RefreshCw, Loader2 } from "lucide-react";
import { useEditorStore } from "@/lib/stores/editorStore";
import { api } from "@/lib/api";
import { sendCopilotPromptForPlan } from "@/lib/copilotPlan";
import { useToast } from "@/components/ui/Toast";
import { friendlyErrorMessage } from "@/lib/friendlyError";
import { cn } from "@/lib/utils";
import styles from "./SceneBlocks.module.css";

const ROLE_HEX: Record<SceneRole, string> = {
  hook: "#ff5c7a",
  problem: "#f5b942",
  explanation: "#3ea6ff",
  demo: "#3ea6ff",
  comparison: "#b57bff",
  proof: "#00e5ff",
  cta: "#3ce86b",
};

const ROLE_LABEL: Record<SceneRole, string> = {
  hook: "Hook",
  problem: "Problem",
  explanation: "Why",
  demo: "Demo",
  comparison: "Comparison",
  proof: "Proof",
  cta: "CTA",
};

/**
 * The default bottom view (Advanced Mode off) — simple scene cards instead of a
 * traditional multi-track timeline, per the "director, not editor" product direction.
 * The full Premiere-style `BottomTimeline` is still there, one Advanced Mode toggle away.
 */
export function SceneBlocks({ projectId, config }: { projectId: string; config: ProjectConfig }) {
  const selectedSceneId = useEditorStore((s) => s.selectedSceneId);
  const selectScene = useEditorStore((s) => s.selectScene);
  const setCurrentFrame = useEditorStore((s) => s.setCurrentFrame);
  const setIsPlaying = useEditorStore((s) => s.setIsPlaying);
  const applyConfig = useEditorStore((s) => s.applyConfig);
  const toast = useToast();
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);

  function handlePreview(sceneId: string, startFrame: number) {
    selectScene(sceneId);
    setCurrentFrame(startFrame);
    setIsPlaying(true);
  }

  async function handleRegenerate(sceneId: string, headline: string) {
    setRegeneratingId(sceneId);
    try {
      const plan = await sendCopilotPromptForPlan(projectId, {
        prompt: `Regenerate the camera, motion, and pacing for the scene "${headline}" to improve retention.`,
        selectedSceneId: sceneId,
      });
      if (plan.actions.length === 0) {
        toast.push({ variant: "info", title: "No changes proposed", description: plan.reasoning });
        return;
      }
      const { config: next, executed } = await api.copilotApply(projectId, plan.actions);
      applyConfig(next);
      const failed = executed.filter((e) => !e.ok);
      toast.push(
        failed.length > 0
          ? { variant: "error", title: `${failed.length} action(s) failed`, description: failed[0].error }
          : { variant: "success", title: "Scene regenerated" }
      );
    } catch (err) {
      toast.push({ variant: "error", title: "Regenerate failed", description: friendlyErrorMessage(err) });
    } finally {
      setRegeneratingId(null);
    }
  }

  return (
    <div className={styles.root}>
      <div className={styles.header}>Scenes</div>
      <div className={styles.row}>
        {config.scenes.map((scene) => (
          <div
            key={scene.id}
            className={cn(styles.card, scene.id === selectedSceneId && styles.cardActive)}
            onClick={() => selectScene(scene.id)}
          >
            <div className={styles.roleBar} style={{ background: ROLE_HEX[scene.role] ?? "#888" }} />
            <span style={{ fontSize: 10, color: ROLE_HEX[scene.role], textTransform: "uppercase", letterSpacing: "0.04em" }}>
              {ROLE_LABEL[scene.role] ?? scene.role}
            </span>
            <p className={styles.title}>{scene.headline}</p>
            <div className={styles.metaRow}>
              <span>{(scene.durationFrames / config.meta.fps).toFixed(1)}s</span>
              <span>
                {scene.voStart.toFixed(1)}–{scene.voEnd.toFixed(1)}s VO
              </span>
              <span>{scene.layers.length} assets</span>
            </div>
            <div className={styles.actions}>
              <button className={styles.actionButton} onClick={(e) => { e.stopPropagation(); handlePreview(scene.id, scene.startFrame); }}>
                <Play size={11} /> Preview
              </button>
              <button
                className={styles.actionButton}
                disabled={regeneratingId === scene.id}
                onClick={(e) => { e.stopPropagation(); handleRegenerate(scene.id, scene.headline); }}
              >
                {regeneratingId === scene.id ? <Loader2 size={11} className="animate-spin" /> : <RefreshCw size={11} />} Regenerate
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
