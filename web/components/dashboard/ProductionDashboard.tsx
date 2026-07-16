"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { Check, Film } from "lucide-react";
import type { ProjectConfig } from "@engine/types";
import { Button } from "@/components/ui/Button";
import { computeAssetCounts, computeProductionSummary } from "@/lib/productionStatus";
import { AssetStatusCard } from "./AssetStatusCard";
import { SceneStatusList } from "./SceneStatusList";
import { AIProducerPanel } from "./AIProducerPanel";
import styles from "./ProductionDashboard.module.css";

interface StoryBeat {
  id: string;
  purpose: string;
  headline: string;
  start: number;
  end: number;
  dominantEmotion?: string;
  intensity?: number;
}
interface DirectionBeat {
  beatId: string;
  attentionScore: number;
  predictedDrop: boolean;
}

export function ProductionDashboard({
  projectId,
  projectName,
  platform,
  hasScript,
  hasVoice,
  hasStory,
  hasDirection,
  hasConfig,
  storyBeats,
  directionBeats,
  scores,
  qualityGatePassed,
  critique,
  latestRevisionActions,
  assetBeats,
  config,
  renderCount,
}: {
  projectId: string;
  projectName: string;
  platform: string;
  hasScript: boolean;
  hasVoice: boolean;
  hasStory: boolean;
  hasDirection: boolean;
  hasConfig: boolean;
  storyBeats: StoryBeat[];
  directionBeats: DirectionBeat[] | undefined;
  scores: { overall: number; hook: number; retention: number; visualQuality: number; motionQuality: number; brandConsistency: number } | undefined;
  qualityGatePassed: boolean | undefined;
  critique: Array<{ category: string; beatId?: string; severity: "low" | "medium" | "high"; message: string; recommendation: string }>;
  latestRevisionActions: Array<{ beatId: string; field: "camera" | "motionIntensity" | "typography" | "asset" | "transition"; from: string; to: string; reason: string }>;
  assetBeats: Array<{ beatId: string; assets: Array<{ assetName: string }> }> | undefined;
  config: ProjectConfig | null;
  renderCount: number;
}) {
  const assetCounts = computeAssetCounts(assetBeats, config);
  const summary = computeProductionSummary({
    hasScript,
    hasVoice,
    hasStory,
    beatCount: storyBeats.length,
    hasDirection,
    hasConfig,
    renderCount,
    assetCounts,
    unresolvedCritiqueCount: critique.length,
  });

  const durationSeconds = config
    ? (config.scenes[config.scenes.length - 1]?.startFrame ?? 0) / config.meta.fps + (config.scenes[config.scenes.length - 1]?.durationFrames ?? 0) / config.meta.fps
    : storyBeats[storyBeats.length - 1]?.end;

  const longestScene = storyBeats.length ? storyBeats.reduce((a, b) => ((b.end - b.start > a.end - a.start ? b : a))) : null;
  const weakestScene =
    directionBeats && directionBeats.length
      ? storyBeats.find((b) => b.id === directionBeats.reduce((a, d) => (d.attentionScore < a.attentionScore ? d : a)).beatId)
      : null;
  const mostDynamicScene = storyBeats.length ? storyBeats.reduce((a, b) => ((b.intensity ?? 0) > (a.intensity ?? 0) ? b : a)) : null;

  const isComplete = summary.progressPercent === 100;

  return (
    <div className={styles.root}>
      {isComplete && <Confetti />}

      <div className={styles.header}>
        <div className={styles.thumb}>
          <Film size={28} />
        </div>
        <div className={styles.headerMeta}>
          <p className={styles.projectName}>{projectName}</p>
          <div className={styles.metaRow}>
            <span>{platform}</span>
            {durationSeconds !== undefined && <span>{Math.round(durationSeconds)}s</span>}
            <span>{isComplete ? "Complete" : "In Progress"}</span>
          </div>
        </div>
      </div>

      <div className={styles.progressCard}>
        <div className={styles.progressTop}>
          <span className={styles.progressLabel}>Production Progress</span>
          <span className={styles.progressPercent}>{summary.progressPercent}%</span>
        </div>
        <div className={styles.progressTrack}>
          <motion.div className={styles.progressFill} initial={{ width: 0 }} animate={{ width: `${summary.progressPercent}%` }} />
        </div>

        <div className={styles.checklist}>
          {summary.steps.map((step) => (
            <div key={step.key} className={styles.checklistItem}>
              <span
                className={styles.checkIcon}
                style={{
                  background: step.done ? "color-mix(in srgb, var(--accent-success) 20%, transparent)" : step.warning ? "color-mix(in srgb, var(--accent-warning) 20%, transparent)" : "var(--bg-3)",
                }}
              >
                {step.done ? (
                  <Check size={11} color="var(--accent-success)" />
                ) : step.warning ? (
                  <span style={{ color: "var(--accent-warning)", fontSize: 11 }}>!</span>
                ) : (
                  <span style={{ color: "var(--text-tertiary)", fontSize: 11 }}>○</span>
                )}
              </span>
              {step.warning ?? step.label}
            </div>
          ))}
        </div>

        <p style={{ marginTop: 14, fontSize: "var(--text-xs)", color: "var(--text-tertiary)" }}>
          Estimated time remaining: ~{summary.estimatedMinutesRemaining % 1 === 0 ? summary.estimatedMinutesRemaining : summary.estimatedMinutesRemaining.toFixed(1)} min
        </p>
      </div>

      <div className={styles.progressCard}>
        <span className={styles.progressLabel}>Production Steps</span>
        <div className={styles.pipeline}>
          {summary.steps.map((step, i) => {
            const isActive = !step.done && summary.steps.slice(0, i).every((s) => s.done);
            return (
              <div key={step.key} style={{ display: "flex", alignItems: "center" }}>
                <div className={styles.pipelineStep}>
                  <div className={`${styles.pipelineCircle} ${step.done ? styles.pipelineCircleDone : isActive ? styles.pipelineCircleActive : ""}`}>
                    {step.done ? <Check size={14} /> : i + 1}
                  </div>
                  <span className={styles.pipelineLabel}>{step.label}</span>
                </div>
                {i < summary.steps.length - 1 && <div className={styles.pipelineConnector} />}
              </div>
            );
          })}
        </div>
      </div>

      <div className={styles.grid}>
        <AssetStatusCard projectId={projectId} counts={assetCounts} />
        {scores && (
          <div className={styles.card}>
            <p className={styles.cardTitle}>Project Health</p>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 10 }}>
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: "999px",
                  border: `2px solid ${qualityGatePassed ? "var(--accent-success)" : "var(--accent-warning)"}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: "var(--font-display)",
                  fontWeight: 600,
                  fontSize: "var(--text-lg)",
                }}
              >
                {scores.overall}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px 16px", flex: 1 }}>
                <ScoreRow label="Hook" value={scores.hook} />
                <ScoreRow label="Retention" value={scores.retention} />
                <ScoreRow label="Visual" value={scores.visualQuality} />
                <ScoreRow label="Motion" value={scores.motionQuality} />
                <ScoreRow label="Brand" value={scores.brandConsistency} />
              </div>
            </div>
          </div>
        )}
      </div>

      <div className={styles.grid}>
        <SceneStatusList storyBeats={storyBeats} directionBeats={directionBeats} assetBeats={assetBeats} config={config} hasVoice={hasVoice} />
        <AIProducerPanel projectId={projectId} scores={scores} critique={critique} revisionActions={latestRevisionActions} />
      </div>

      {(longestScene || weakestScene || mostDynamicScene) && (
        <div className={styles.card}>
          <p className={styles.cardTitle}>Production Insights</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginTop: 12 }}>
            {longestScene && <InsightTile label="Longest Scene" value={longestScene.headline} />}
            {weakestScene && <InsightTile label="Weakest Scene" value={weakestScene.headline} />}
            {mostDynamicScene && <InsightTile label="Most Dynamic Scene" value={mostDynamicScene.headline} />}
          </div>
        </div>
      )}

      <div className={styles.nextAction}>
        <div>
          <p className={styles.nextActionLabel}>Next Action</p>
          <p className={styles.nextActionText}>{summary.nextActionLabel}</p>
        </div>
        <Button asChild size="lg">
          <Link href={`/studio/${projectId}`}>{summary.nextActionLabel}</Link>
        </Button>
      </div>
    </div>
  );
}

function ScoreRow({ label, value }: { label: string; value: number }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--text-xs)" }}>
      <span style={{ color: "var(--text-tertiary)" }}>{label}</span>
      <span style={{ color: "var(--text-primary)" }}>{value}</span>
    </div>
  );
}

function InsightTile({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p style={{ fontSize: "var(--text-2xs)", textTransform: "uppercase", letterSpacing: "0.04em", color: "var(--text-tertiary)" }}>{label}</p>
      <p style={{ fontSize: "var(--text-sm)", color: "var(--text-primary)", marginTop: 4 }}>{value}</p>
    </div>
  );
}

const CONFETTI_COLORS = ["#3ea6ff", "#00e5ff", "#3ce86b", "#f5b942", "#ff5c7a"];

function Confetti() {
  return (
    <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 100, overflow: "hidden" }}>
      {Array.from({ length: 24 }).map((_, i) => (
        <motion.div
          key={i}
          initial={{ y: -20, x: `${Math.random() * 100}vw`, opacity: 1, rotate: 0 }}
          animate={{ y: "100vh", opacity: 0, rotate: 360 }}
          transition={{ duration: 2 + Math.random(), ease: "easeIn", delay: Math.random() * 0.5 }}
          style={{
            position: "absolute",
            width: 8,
            height: 8,
            borderRadius: 2,
            background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          }}
        />
      ))}
    </div>
  );
}
