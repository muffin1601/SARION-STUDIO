"use client";
import { Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/shell/EmptyState";
import type { DirectionSummary } from "@/components/studio/inspector/DirectorTab";
import styles from "../ContextPanel.module.css";

/** Project-wide AI Director summary — real `direction.json` scores/critique, the exact
 * data the Inspector's Director tab uses for its per-scene one-click-apply, surfaced here
 * as the "what does the AI think of this whole video" view the redesign brief asks for. */
export function DirectorSection({ direction }: { direction: DirectionSummary | null }) {
  if (!direction) {
    return <EmptyState icon={Sparkles} title="No AI direction yet" description="Run Analysis on the project overview page to get quality scores and creative suggestions." />;
  }

  return (
    <div>
      <div className={styles.scoreGrid} style={{ marginBottom: 12 }}>
        <div className={styles.scoreTile}>
          <p className={styles.scoreLabel}>Overall</p>
          <p className={styles.scoreValue}>{direction.scores.overall}</p>
        </div>
        <div className={styles.scoreTile}>
          <p className={styles.scoreLabel}>Hook</p>
          <p className={styles.scoreValue}>{direction.scores.hook}</p>
        </div>
        <div className={styles.scoreTile}>
          <p className={styles.scoreLabel}>Retention</p>
          <p className={styles.scoreValue}>{direction.scores.retention}</p>
        </div>
        <div className={styles.scoreTile}>
          <p className={styles.scoreLabel}>Visual</p>
          <p className={styles.scoreValue}>{direction.scores.visualQuality}</p>
        </div>
      </div>

      <Badge variant={direction.qualityGate.passed ? "success" : "warning"}>{direction.qualityGate.passed ? "Quality gate passed" : "Needs revision"}</Badge>
      {!direction.qualityGate.passed && direction.qualityGate.blockingReasons.length > 0 && (
        <ul style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 4 }}>
          {direction.qualityGate.blockingReasons.map((reason, i) => (
            <li key={i} className={styles.listItemMeta} style={{ color: "var(--accent-warning)" }}>
              {reason}
            </li>
          ))}
        </ul>
      )}

      <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 6 }}>
        {direction.critique.slice(0, 8).map((c, i) => (
          <div key={i} className={styles.listItem}>
            <span className={styles.listItemTitle}>{c.category.replace(/_/g, " ")}</span>
            <span className={styles.listItemMeta}>{c.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
