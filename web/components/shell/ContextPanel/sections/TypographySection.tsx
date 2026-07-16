"use client";
import captionStylesJson from "@engine/presets/captionStyles.json";
import type { CaptionStyle, ProjectConfig } from "@engine/types";
import { Type } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import styles from "../ContextPanel.module.css";

const CAPTION_STYLES = captionStylesJson as CaptionStyle[];

/** Browses the real caption style presets — the current project's active style (and any
 * Inspector Typography-tab override) is highlighted. Full editing (font/weight/size/
 * gradient/stroke/shadow/etc.) lives in the Inspector's Typography tab, which edits the
 * project-wide `captionStyleOverride`. */
export function TypographySection({ config }: { config: ProjectConfig | null }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {CAPTION_STYLES.map((style) => {
        const active = config?.meta.captionStyleId === style.id;
        return (
          <div key={style.id} className={styles.listItem} style={active ? { borderColor: "var(--accent-primary)" } : undefined}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span className={styles.listItemTitle}>{style.name}</span>
              {active && <Badge variant="primary">Active</Badge>}
            </div>
            <span className={styles.listItemMeta}>
              {style.fontSize}px · weight {style.fontWeight} · {style.position}
            </span>
          </div>
        );
      })}
      {config?.meta.captionStyleOverride && (
        <div className={styles.listItem} style={{ borderColor: "var(--accent-warning)" }}>
          <span className={styles.listItemTitle} style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Type size={12} /> Custom override active
          </span>
          <span className={styles.listItemMeta}>Edited via the Inspector&apos;s Typography tab</span>
        </div>
      )}
    </div>
  );
}
