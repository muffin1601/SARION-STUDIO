"use client";
import { useState } from "react";
import type { CreatorScore } from "@/lib/creatorScore";
import styles from "./producer.module.css";

const SCORE_LABELS: Record<keyof CreatorScore, string> = {
  overall: "Overall",
  hook: "Hook",
  retention: "Retention",
  motion: "Motion",
  story: "Story",
  cta: "CTA",
  visualEnergy: "Visual Energy",
  readability: "Readability",
  pacing: "Pacing",
  audio: "Audio",
};

/** The extended Creator Score — `overall`/`hook`/`retention`/`motion`/`story`/`cta` pass
 * through the real AI Director scores untouched; `visualEnergy`/`readability`/`pacing`/`audio`
 * are new, data-derived (never fabricated). "Why" is generated on demand, same
 * Gemini-grounded-reasoning pattern the Director Screen already uses for per-scene reasoning. */
export function CreatorScoreCard({ score, onExplain }: { score: CreatorScore; onExplain: () => Promise<string> }) {
  const [reasoning, setReasoning] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleExplain() {
    setLoading(true);
    try {
      setReasoning(await onExplain());
    } catch {
      setReasoning("Couldn't generate an explanation right now.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={styles.card}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        {(Object.keys(SCORE_LABELS) as (keyof CreatorScore)[]).map((key) => (
          <div key={key}>
            <p className={styles.confidence}>{SCORE_LABELS[key]}</p>
            <p className={styles.cardTitle}>{Math.round(score[key])}</p>
          </div>
        ))}
      </div>
      {reasoning ? (
        <p className={styles.whyText}>{reasoning}</p>
      ) : (
        <button className={styles.link} onClick={handleExplain} disabled={loading}>
          {loading ? "Thinking…" : "Why these scores?"}
        </button>
      )}
    </div>
  );
}
