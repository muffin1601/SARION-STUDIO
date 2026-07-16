"use client";
import { Check, AlertTriangle, Minus } from "lucide-react";
import type { ProjectConfig } from "@engine/types";
import { Badge } from "@/components/ui/Badge";
import styles from "./ProductionDashboard.module.css";

interface StoryBeat {
  id: string;
  purpose: string;
  headline: string;
}
interface DirectionBeat {
  beatId: string;
  attentionScore: number;
  predictedDrop: boolean;
}
interface AssetBeat {
  beatId: string;
  assets: Array<{ assetName: string }>;
}

function StatusIcon({ state }: { state: "ok" | "warn" | "none" }) {
  if (state === "ok") return <Check size={13} color="var(--accent-success)" />;
  if (state === "warn") return <AlertTriangle size={13} color="var(--accent-warning)" />;
  return <Minus size={13} color="var(--text-tertiary)" />;
}

export function SceneStatusList({
  storyBeats,
  directionBeats,
  assetBeats,
  config,
  hasVoice,
}: {
  storyBeats: StoryBeat[];
  directionBeats: DirectionBeat[] | undefined;
  assetBeats: AssetBeat[] | undefined;
  config: ProjectConfig | null;
  hasVoice: boolean;
}) {
  return (
    <div className={styles.card}>
      <p className={styles.cardTitle}>Scene Status</p>
      <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 14 }}>
        {storyBeats.map((beat) => {
          const direction = directionBeats?.find((d) => d.beatId === beat.id);
          const assetBeat = assetBeats?.find((a) => a.beatId === beat.id);
          const scene = config?.scenes.find((s) => s.id === beat.id);

          const resolvedNames = new Set<string>();
          if (scene) {
            for (const layer of scene.layers) {
              const ref = layer.props?.assetRef as { name?: string } | undefined;
              if (ref?.name) resolvedNames.add(ref.name);
            }
          }
          const assetsMissing = assetBeat ? assetBeat.assets.filter((a) => !resolvedNames.has(a.assetName)).length : 0;
          const assetsState: "ok" | "warn" | "none" = !assetBeat ? "none" : assetsMissing === 0 ? "ok" : "warn";
          const motionState: "ok" | "warn" | "none" = !scene ? "none" : scene.motionDirective ? "ok" : "warn";
          const captionsState: "ok" | "warn" | "none" = hasVoice ? "ok" : "none";
          const voiceState: "ok" | "warn" | "none" = hasVoice ? "ok" : "warn";

          return (
            <div key={beat.id} style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 10 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                  <Badge variant="outline">{beat.purpose}</Badge>
                  <span style={{ fontSize: "var(--text-sm)", color: "var(--text-primary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {beat.headline}
                  </span>
                </div>
                {direction && (
                  <span style={{ fontFamily: "var(--font-display)", fontWeight: 600, fontSize: "var(--text-sm)", color: "var(--text-primary)" }}>
                    {Math.round(direction.attentionScore)}
                  </span>
                )}
              </div>
              <div style={{ display: "flex", gap: 16, marginTop: 6, fontSize: "var(--text-2xs)", color: "var(--text-tertiary)" }}>
                <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <StatusIcon state={voiceState} /> Voice
                </span>
                <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <StatusIcon state={assetsState} /> Assets
                </span>
                <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <StatusIcon state={motionState} /> Motion
                </span>
                <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <StatusIcon state={captionsState} /> Captions
                </span>
                {direction?.predictedDrop && (
                  <span style={{ color: "var(--accent-warning)" }}>Predicted drop</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
