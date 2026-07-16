"use client";
import type { ProjectConfig, Scene, SceneRole } from "@engine/types";
import { api } from "@/lib/api";
import { useEditorStore } from "@/lib/stores/editorStore";
import { useToast } from "@/components/ui/Toast";
import { LabeledSelect, LabeledText, LabeledNumber, LabeledToggle } from "./Field";
import { SCENE_ROLES } from "./constants";

export function PropertiesTab({ projectId, config, scene }: { projectId: string; config: ProjectConfig; scene: Scene }) {
  const applyConfig = useEditorStore((s) => s.applyConfig);
  const toast = useToast();

  async function patch(p: Parameters<typeof api.updateScene>[2]) {
    try {
      const { config: next } = await api.updateScene(projectId, scene.id, p);
      applyConfig(next);
    } catch (err) {
      toast.push({ variant: "error", title: "Couldn't update scene", description: err instanceof Error ? err.message : undefined });
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <LabeledText label="Headline" value={scene.headline} onCommit={(headline) => patch({ headline })} />
      <LabeledText label="Subtitle" value={scene.subtitle ?? ""} onCommit={(subtitle) => patch({ subtitle })} />
      <LabeledSelect label="Scene Role" value={scene.role} options={SCENE_ROLES} onChange={(role) => patch({ role: role as SceneRole })} />
      <LabeledNumber
        label="Scene Duration (seconds)"
        value={scene.durationFrames / config.meta.fps}
        min={0.1}
        step={0.1}
        onCommit={(seconds) => patch({ durationFrames: Math.max(3, Math.round(seconds * config.meta.fps)) })}
      />
      <LabeledToggle label="Scene Visibility" value={scene.visible !== false} onChange={(v) => patch({ visible: v })} />
      <LabeledToggle label="Scene Lock" value={scene.locked === true} onChange={(v) => patch({ locked: v })} />
      <div>
        <label className="text-[11px] text-muted uppercase tracking-wide">Scene Notes</label>
        <textarea
          defaultValue={scene.notes ?? ""}
          key={scene.notes}
          onBlur={(e) => patch({ notes: e.target.value })}
          rows={3}
          className="mt-1 w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-white outline-none focus:border-primary/60 resize-none"
        />
      </div>
      <div>
        <label className="text-[11px] text-muted uppercase tracking-wide">Transcript</label>
        <p className="mt-1 text-xs text-white/70 leading-relaxed">{scene.transcriptText}</p>
      </div>
    </div>
  );
}
