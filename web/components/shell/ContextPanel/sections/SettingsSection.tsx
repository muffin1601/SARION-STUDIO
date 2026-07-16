"use client";
import type { ProjectConfig } from "@engine/types";
import styles from "../ContextPanel.module.css";

export function SettingsSection({ config }: { config: ProjectConfig | null }) {
  if (!config) return null;
  const rows: Array<[string, string]> = [
    ["Format", config.meta.format],
    ["Aspect", config.meta.aspectRatio],
    ["Resolution", config.meta.resolution],
    ["FPS", String(config.meta.fps)],
    ["Theme", config.meta.themeId],
    ["Motion pack", config.meta.motionPackId],
  ];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
      {rows.map(([label, value]) => (
        <div key={label} className={styles.listItem} style={{ flexDirection: "row", justifyContent: "space-between", cursor: "default" }}>
          <span className={styles.listItemMeta}>{label}</span>
          <span style={{ fontSize: "var(--text-sm)", color: "var(--text-primary)" }}>{value}</span>
        </div>
      ))}
    </div>
  );
}
