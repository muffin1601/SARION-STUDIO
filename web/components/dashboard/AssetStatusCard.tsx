"use client";
import Link from "next/link";
import { ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { AssetCounts } from "@/lib/productionStatus";
import styles from "./ProductionDashboard.module.css";

export function AssetStatusCard({ projectId, counts }: { projectId: string; counts: AssetCounts | null }) {
  if (!counts || counts.total === 0) {
    return (
      <div className={styles.card}>
        <p className={styles.cardTitle}>Assets</p>
        <p className={styles.cardSubtitle}>Run Analysis first — the AI Director generates the asset list from your script.</p>
      </div>
    );
  }

  return (
    <div className={styles.card}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <p className={styles.cardTitle}>Assets</p>
          <p className={styles.cardSubtitle}>
            {counts.ready} / {counts.total} Ready
          </p>
        </div>
        <ImageIcon size={20} color="var(--text-tertiary)" />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 16 }}>
        <Stat label="Missing" value={counts.missing} color="var(--accent-danger)" />
        <Stat label="AI Suggested" value={counts.aiSuggested} color="var(--accent-primary)" />
      </div>

      <Button asChild size="sm" variant="secondary" className="mt-4">
        <Link href={`/studio/${projectId}`}>Review Assets</Link>
      </Button>
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <p style={{ fontFamily: "var(--font-display)", fontSize: "var(--text-lg)", fontWeight: 600, color }}>{value}</p>
      <p style={{ fontSize: "var(--text-2xs)", color: "var(--text-tertiary)" }}>{label}</p>
    </div>
  );
}
