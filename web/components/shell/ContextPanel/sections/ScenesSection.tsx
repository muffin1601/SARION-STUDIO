"use client";
import type { ProjectConfig, SceneRole } from "@engine/types";
import { Clapperboard } from "lucide-react";
import { useEditorStore } from "@/lib/stores/editorStore";
import { EmptyState } from "@/components/shell/EmptyState";
import { cn } from "@/lib/utils";
import styles from "../ContextPanel.module.css";

const ROLE_HEX: Record<SceneRole, string> = {
  hook: "#ff5c7a",
  problem: "#f5b942",
  explanation: "#3ea6ff",
  demo: "#3ea6ff",
  comparison: "#b57bff",
  proof: "#00e5ff",
  cta: "#3ce86b",
};

export function ScenesSection({ config }: { config: ProjectConfig | null }) {
  const selectedSceneId = useEditorStore((s) => s.selectedSceneId);
  const selectScene = useEditorStore((s) => s.selectScene);
  const setCurrentFrame = useEditorStore((s) => s.setCurrentFrame);

  if (!config || config.scenes.length === 0) {
    return <EmptyState icon={Clapperboard} title="No scenes yet" description="Run Build on the project overview page once your script, voice, and analysis are ready." />;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      {config.scenes.map((scene, i) => (
        <button
          key={scene.id}
          className={cn(styles.listItem, scene.id === selectedSceneId && styles.listItemActive)}
          onClick={() => {
            selectScene(scene.id);
            setCurrentFrame(scene.startFrame);
          }}
          style={{ textAlign: "left", width: "100%" }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span className={styles.dot} style={{ background: ROLE_HEX[scene.role] ?? "#888" }} />
            <span className={styles.listItemTitle}>
              {i + 1}. {scene.headline}
            </span>
          </div>
          <span className={styles.listItemMeta}>
            {scene.role} · {(scene.durationFrames / config.meta.fps).toFixed(1)}s
          </span>
        </button>
      ))}
    </div>
  );
}
