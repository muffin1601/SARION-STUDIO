"use client";
import { useState } from "react";
import type { ProjectConfig } from "@engine/types";
import { Clapperboard, ImageIcon, Wand2, Type, Sparkles, Settings as SettingsIcon, Rocket } from "lucide-react";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import type { DirectionSummary } from "@/components/studio/inspector/DirectorTab";
import { CopilotPanel } from "@/components/studio/copilot/CopilotPanel";
import { ProducerSection } from "@/components/studio/producer/ProducerSection";
import { ScenesSection } from "./sections/ScenesSection";
import { AssetsSection } from "./sections/AssetsSection";
import { AnimationSection } from "./sections/AnimationSection";
import { TypographySection } from "./sections/TypographySection";
import { DirectorSection } from "./sections/DirectorSection";
import { ThumbnailSeoSection } from "./sections/ThumbnailSeoSection";
import { SettingsSection } from "./sections/SettingsSection";
import styles from "./ContextPanel.module.css";

const TOOLS = [
  { id: "scenes", label: "Scenes", icon: Clapperboard },
  { id: "assets", label: "Assets", icon: ImageIcon },
  { id: "animation", label: "Animation", icon: Wand2 },
  { id: "typography", label: "Typography", icon: Type },
  { id: "director", label: "Director", icon: Sparkles },
  { id: "ai", label: "Producer", icon: Sparkles },
  { id: "publish", label: "Thumbnail & SEO", icon: Rocket },
  { id: "settings", label: "Settings", icon: SettingsIcon },
] as const;

type ToolId = (typeof TOOLS)[number]["id"];

/** Replaces the old combined `LeftSidebar.tsx` — a dedicated icon rail (the tool selector)
 * plus a content pane whose contents switch per tool, all backed by real project/direction
 * data passed down from the Studio page exactly as before. */
export function ContextPanel({ projectId, config, direction }: { projectId: string; config: ProjectConfig | null; direction: DirectionSummary | null }) {
  const [tool, setTool] = useState<ToolId>("scenes");
  const activeTool = TOOLS.find((t) => t.id === tool)!;

  return (
    <div className={styles.root}>
      <div className={styles.rail}>
        {TOOLS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={cn(styles.railButton, tool === id && styles.railButtonActive)}
            onClick={() => {
              setTool(id);
              api.track(projectId, { type: "client", action: "panel_opened", panel: id });
            }}
          >
            <Icon size={17} />
            <span className={styles.tooltip}>{label}</span>
          </button>
        ))}
      </div>

      <div className={styles.content}>
        {tool !== "ai" && (
          <div className={styles.header}>
            <span className={styles.headerTitle}>{activeTool.label}</span>
          </div>
        )}
        <div className={tool === "ai" ? undefined : styles.body} style={tool === "ai" ? { flex: 1, minHeight: 0, display: "flex", flexDirection: "column" } : undefined}>
          {tool === "scenes" && <ScenesSection config={config} />}
          {tool === "assets" && <AssetsSection projectId={projectId} />}
          {tool === "animation" && <AnimationSection />}
          {tool === "typography" && <TypographySection config={config} />}
          {tool === "director" && <DirectorSection direction={direction} />}
          {tool === "ai" && (
            <>
              <div className={styles.body} style={{ flexShrink: 0, maxHeight: "50%", overflowY: "auto" }}>
                <ProducerSection projectId={projectId} config={config} />
              </div>
              <div style={{ flex: 1, minHeight: 0 }}>
                <CopilotPanel projectId={projectId} />
              </div>
            </>
          )}
          {tool === "publish" && <ThumbnailSeoSection projectId={projectId} />}
          {tool === "settings" && <SettingsSection config={config} />}
        </div>
      </div>
    </div>
  );
}
