"use client";
import { useEffect, useState } from "react";
import type { ProjectConfig } from "@engine/types";
import type { CopilotAction } from "@engine/copilot/types";
import { api } from "@/lib/api";
import type { ProducerFinding } from "@/lib/producerAnalysis";
import type { CreatorScore } from "@/lib/creatorScore";
import type { PatchHistoryEntry } from "@/lib/engineBridge/patchHistory";
import { useEditorStore } from "@/lib/stores/editorStore";
import { FindingCard } from "./FindingCard";
import { PatchCard } from "./PatchCard";
import { HistoryList } from "./HistoryList";
import { CreatorScoreCard } from "./CreatorScoreCard";
import styles from "./producer.module.css";

interface ProposedPatch {
  finding: ProducerFinding;
  actions: CopilotAction[];
}

/**
 * The AI Producer panel: real findings + Creator Score (`analyzeProject`/`computeCreatorScore`,
 * pure heuristics over already-existing story/direction/config data), Patch Review (nothing
 * mutates until Accepted), and the persisted Patch/Project History with rollback. Sits above
 * the untouched `CopilotPanel` ("Producer Chat" — the same Gemini/ActionPlanner/copilotExecutor
 * pipeline, reused as-is) in the same rail slot.
 */
export function ProducerSection({ projectId, config }: { projectId: string; config: ProjectConfig | null }) {
  const [findings, setFindings] = useState<ProducerFinding[]>([]);
  const [creatorScore, setCreatorScore] = useState<CreatorScore | null>(null);
  const [history, setHistory] = useState<PatchHistoryEntry[]>([]);
  const [proposed, setProposed] = useState<ProposedPatch | null>(null);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const setPendingCopilotPrompt = useEditorStore((s) => s.setPendingCopilotPrompt);

  async function refresh() {
    const [analysis, historyResult] = await Promise.all([api.getProducerAnalysis(projectId), api.getPatchHistory(projectId)]);
    setFindings(analysis.findings);
    setCreatorScore(analysis.creatorScore);
    setHistory(historyResult.history);
    setLoaded(true);
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  async function handleGeneratePatch(finding: ProducerFinding) {
    setBusy(true);
    try {
      const { actions } = await api.proposePatch(projectId, finding);
      if (actions.length === 0) return;
      setProposed({ finding, actions });
    } finally {
      setBusy(false);
    }
  }

  async function handleAccept() {
    if (!proposed) return;
    setBusy(true);
    try {
      await api.acceptPatch(projectId, proposed.actions, proposed.finding.recommendation);
      setProposed(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  function handleSendToCopilot(finding: ProducerFinding) {
    setPendingCopilotPrompt(`${finding.message} ${finding.recommendation}`.trim());
  }

  async function handleRollback(entryId: string) {
    setBusy(true);
    try {
      await api.rollbackPatch(projectId, entryId);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  if (!loaded) return <p className={styles.improvement}>Loading Producer analysis…</p>;
  if (!config) return <p className={styles.improvement}>Build the project first to unlock Producer analysis.</p>;

  return (
    <div>
      {creatorScore && (
        <div className={styles.section}>
          <p className={styles.sectionTitle}>Creator Score</p>
          <CreatorScoreCard score={creatorScore} onExplain={async () => (await api.explainCreatorScore(projectId)).reasoning} />
        </div>
      )}

      {proposed && (
        <div className={styles.section}>
          <p className={styles.sectionTitle}>Patch Review</p>
          <PatchCard
            finding={proposed.finding}
            actions={proposed.actions}
            config={config}
            onAccept={handleAccept}
            onReject={() => setProposed(null)}
          />
        </div>
      )}

      <div className={styles.section}>
        <p className={styles.sectionTitle}>Findings</p>
        {findings.length === 0 && <p className={styles.improvement}>No findings yet — this project looks solid.</p>}
        {findings.map((f, i) => (
          <FindingCard key={i} finding={f} onGeneratePatch={() => handleGeneratePatch(f)} onSendToCopilot={() => handleSendToCopilot(f)} disabled={busy} />
        ))}
      </div>

      <div className={styles.section}>
        <p className={styles.sectionTitle}>History</p>
        <HistoryList history={history} onRollback={handleRollback} />
      </div>
    </div>
  );
}
