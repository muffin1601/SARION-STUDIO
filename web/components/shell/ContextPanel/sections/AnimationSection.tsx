"use client";
import animationPresets from "@engine/presets/animationPresets.json";
import { Wand2 } from "lucide-react";
import { EmptyState } from "@/components/shell/EmptyState";
import styles from "../ContextPanel.module.css";

const PRESETS = animationPresets as Array<{ id: string; label: string; durationFrames: number; spring?: { damping: number; stiffness: number } }>;

/** Browses the real animation preset library (`src/presets/animationPresets.json`) — the
 * exact same ids the Inspector's Motion/Animation tabs let you assign to a layer. Selecting
 * a layer in the timeline, then opening the Motion tab, is still how you apply one. */
export function AnimationSection() {
  if (PRESETS.length === 0) {
    return <EmptyState icon={Wand2} title="No presets yet" description="Animation presets live in src/presets/animationPresets.json." />;
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {PRESETS.map((p) => (
        <div key={p.id} className={styles.listItem}>
          <span className={styles.listItemTitle}>{p.label}</span>
          <span className={styles.listItemMeta}>
            {p.durationFrames}f{p.spring ? ` · spring ${p.spring.damping}/${p.spring.stiffness}` : ""}
          </span>
        </div>
      ))}
    </div>
  );
}
