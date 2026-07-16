"use client";
import { useState } from "react";
import type { ProjectConfig } from "@engine/types";
import type { CopilotAction } from "@engine/copilot/types";
import type { ProducerFinding } from "@/lib/producerAnalysis";
import styles from "./producer.module.css";

function describeAction(action: CopilotAction, config: ProjectConfig): { before: string; after: string } {
  if (action.type === "updateScene") {
    const scene = config.scenes.find((s) => s.id === action.sceneId);
    const keys = Object.keys(action.patch);
    const before = keys.map((k) => `${k}: ${JSON.stringify((scene as any)?.[k])}`).join(", ");
    const after = keys.map((k) => `${k}: ${JSON.stringify((action.patch as any)[k])}`).join(", ");
    return { before, after };
  }
  if (action.type === "reorderScenes") {
    return { before: config.scenes.map((s) => s.id).join(" → "), after: action.orderedSceneIds.join(" → ") };
  }
  if (action.type === "updateCaptionStyleOverride") {
    return { before: "current caption style", after: Object.entries(action.patch).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(", ") };
  }
  return { before: "-", after: JSON.stringify((action as any).patch ?? action) };
}

/**
 * Shows a proposed patch's real before/after/reason/impact — the AI never edits silently;
 * this is the review surface the founder Accepts or Rejects. Accept calls straight into the
 * existing `applyCopilotPlan`/`copilotExecutor` path (via `api.acceptPatch`), then records
 * history + memory — no separate mutation path exists for Producer patches.
 */
export function PatchCard({
  finding,
  actions,
  config,
  onAccept,
  onReject,
}: {
  finding: ProducerFinding;
  actions: CopilotAction[];
  config: ProjectConfig;
  onAccept: () => void;
  onReject: () => void;
}) {
  const [previewing, setPreviewing] = useState(false);

  return (
    <div className={styles.card}>
      <div className={styles.cardHeader}>
        <span className={styles.cardTitle}>{finding.recommendation}</span>
      </div>
      <p className={styles.evidence}>Reason: {finding.evidence}</p>
      <p className={styles.improvement}>Impact: {finding.expectedImprovement}</p>

      {previewing &&
        actions.map((action, i) => {
          const { before, after } = describeAction(action, config);
          return (
            <div key={i} className={styles.diffRow}>
              <span className={styles.diffBefore}>{before}</span>
              <span className={styles.diffAfter}>{after}</span>
            </div>
          );
        })}
      {!previewing && (
        <button className={styles.link} onClick={() => setPreviewing(true)}>
          Preview before/after
        </button>
      )}

      <div className={styles.actions}>
        <button className={styles.buttonPrimary} onClick={onAccept}>
          Accept
        </button>
        <button className={styles.buttonDanger} onClick={onReject}>
          Reject
        </button>
      </div>
    </div>
  );
}
