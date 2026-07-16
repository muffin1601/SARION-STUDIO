"use client";
import { useState } from "react";
import type { ProjectConfig } from "@engine/types";
import { MousePointerClick } from "lucide-react";
import { useEditorStore } from "@/lib/stores/editorStore";
import { api } from "@/lib/api";
import { EmptyState } from "@/components/shell/EmptyState";
import { cn } from "@/lib/utils";
import styles from "./RightInspector.module.css";
import { PropertiesTab } from "./inspector/PropertiesTab";
import { MotionTab } from "./inspector/MotionTab";
import { CameraTab } from "./inspector/CameraTab";
import { TypographyTab } from "./inspector/TypographyTab";
import { LightingTab } from "./inspector/LightingTab";
import { EffectsTab } from "./inspector/EffectsTab";
import { ParticlesTab } from "./inspector/ParticlesTab";
import { PhysicsTab } from "./inspector/PhysicsTab";
import { DepthTab } from "./inspector/DepthTab";
import { AssetsTab } from "./inspector/AssetsTab";
import { AudioTab } from "./inspector/AudioTab";
import { DirectorTab, type DirectionSummary } from "./inspector/DirectorTab";
import { AnimationTab } from "./inspector/AnimationTab";
import { MetadataTab } from "./inspector/MetadataTab";
import { DirectorScreen } from "./director/DirectorScreen";

const TABS = [
  "Properties",
  "Motion",
  "Camera",
  "Typography",
  "Lighting",
  "Effects",
  "Particles",
  "Physics",
  "Depth",
  "Assets",
  "Audio",
  "Director",
  "Animation",
  "Metadata",
] as const;

export function RightInspector({
  projectId,
  config,
  direction,
}: {
  projectId: string;
  config: ProjectConfig | null;
  direction: DirectionSummary | null;
}) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Properties");
  const selectedSceneId = useEditorStore((s) => s.selectedSceneId);
  const advancedMode = useEditorStore((s) => s.advancedMode);

  const scene = config?.scenes.find((s) => s.id === selectedSceneId) ?? null;

  if (!advancedMode) {
    return (
      <div className={styles.root}>
        {!scene || !config ? (
          <div className={styles.body}>
            <EmptyState icon={MousePointerClick} title="Nothing selected" description="Select a scene to see the AI Director's reasoning and regenerate it." />
          </div>
        ) : (
          <DirectorScreen projectId={projectId} scene={scene} />
        )}
      </div>
    );
  }

  return (
    <div className={styles.root}>
      <div className={styles.tabBar}>
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => {
              setTab(t);
              api.track(projectId, { type: "client", action: "tab_switched", tab: t });
            }}
            className={cn(styles.tab, tab === t && styles.tabActive)}
          >
            {t}
          </button>
        ))}
      </div>

      <div className={styles.body}>
        {!scene || !config ? (
          <EmptyState icon={MousePointerClick} title="Nothing selected" description="Select a scene on the timeline to edit its properties, motion, typography, and more." />
        ) : tab === "Properties" ? (
          <PropertiesTab projectId={projectId} config={config} scene={scene} />
        ) : tab === "Motion" ? (
          <MotionTab projectId={projectId} scene={scene} />
        ) : tab === "Camera" ? (
          <CameraTab projectId={projectId} scene={scene} />
        ) : tab === "Typography" ? (
          <TypographyTab projectId={projectId} config={config} />
        ) : tab === "Lighting" ? (
          <LightingTab projectId={projectId} scene={scene} />
        ) : tab === "Effects" ? (
          <EffectsTab projectId={projectId} scene={scene} />
        ) : tab === "Particles" ? (
          <ParticlesTab projectId={projectId} scene={scene} />
        ) : tab === "Physics" ? (
          <PhysicsTab projectId={projectId} scene={scene} />
        ) : tab === "Depth" ? (
          <DepthTab projectId={projectId} scene={scene} />
        ) : tab === "Assets" ? (
          <AssetsTab projectId={projectId} scene={scene} />
        ) : tab === "Audio" ? (
          <AudioTab projectId={projectId} config={config} />
        ) : tab === "Director" ? (
          <DirectorTab projectId={projectId} scene={scene} direction={direction} />
        ) : tab === "Animation" ? (
          <AnimationTab projectId={projectId} scene={scene} />
        ) : (
          <MetadataTab config={config} scene={scene} />
        )}
      </div>
    </div>
  );
}
