"use client";
import { cn } from "@/lib/utils";
import type { ProducerFinding } from "@/lib/producerAnalysis";
import styles from "./producer.module.css";

/** One `ProducerFinding` — always shows the real confidence/evidence/expected-improvement
 * the analysis computed, never a placeholder. Findings with no safe deterministic patch
 * (hook, brand consistency) show no "Generate Patch" button — they're flagged for the
 * founder's judgment, not auto-fixed; those get "Send to Copilot" instead, so the finding
 * becomes a real conversation instead of a dead end. */
export function FindingCard({
  finding,
  onGeneratePatch,
  onSendToCopilot,
  disabled,
}: {
  finding: ProducerFinding;
  onGeneratePatch: () => void;
  onSendToCopilot: () => void;
  disabled?: boolean;
}) {
  const canPatch = !finding.positive && finding.category !== "hook" && finding.category !== "brand_consistency";

  return (
    <div className={styles.card}>
      <div className={styles.cardHeader}>
        <span className={cn(styles.cardTitle, finding.positive ? styles.positive : styles.negative)}>{finding.message}</span>
        <span className={styles.confidence}>Confidence {finding.confidence}%</span>
      </div>
      <p className={styles.evidence}>{finding.evidence}</p>
      {!finding.positive && <p className={styles.recommendation}>{finding.recommendation}</p>}
      <p className={styles.improvement}>{finding.expectedImprovement}</p>
      {!finding.positive && (
        <div className={styles.actions}>
          {canPatch ? (
            <button className={styles.button} onClick={onGeneratePatch} disabled={disabled}>
              Generate Patch
            </button>
          ) : (
            <button className={styles.button} onClick={onSendToCopilot} disabled={disabled}>
              Send to Copilot
            </button>
          )}
        </div>
      )}
    </div>
  );
}
