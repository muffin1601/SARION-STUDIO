"use client";
import animationPresets from "@engine/presets/animationPresets.json";
import type { ProjectConfig, Scene } from "@engine/types";
import { api } from "@/lib/api";
import { useEditorStore } from "@/lib/stores/editorStore";
import { useToast } from "@/components/ui/Toast";
import { LabeledSelect, LabeledNumber } from "./Field";
import { LayerPicker } from "./LayerPicker";
import { useSelectedLayer } from "./useSelectedLayer";
import { ANIMATION_PRESET_IDS } from "./constants";

const PRESETS = animationPresets as Array<{ id: string; label: string; durationFrames: number; spring?: { damping: number; stiffness: number } }>;

export function MotionTab({ projectId, scene }: { projectId: string; scene: Scene }) {
  const applyConfig = useEditorStore((s) => s.applyConfig);
  const toast = useToast();
  const { layer, layers, selectLayerId } = useSelectedLayer(scene);

  async function patchLayer(patch: Parameters<typeof api.updateLayer>[3]) {
    if (!layer) return;
    try {
      const { config } = await api.updateLayer(projectId, scene.id, layer.id, patch);
      applyConfig(config as ProjectConfig);
    } catch (err) {
      toast.push({ variant: "error", title: "Couldn't update layer motion", description: err instanceof Error ? err.message : undefined });
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <LayerPicker layers={layers} layerId={layer?.id ?? ""} onChange={selectLayerId} />
      {layer && (
        <>
          <LabeledSelect
            label="Enter animation"
            value={layer.animation?.enter ?? "fadeIn"}
            options={ANIMATION_PRESET_IDS}
            onChange={(v) => patchLayer({ animation: { ...layer.animation, enter: v } })}
          />
          <LabeledSelect
            label="Idle animation"
            value={layer.animation?.idle ?? "breathe"}
            options={ANIMATION_PRESET_IDS}
            onChange={(v) => patchLayer({ animation: { ...layer.animation, idle: v } })}
          />
          <LabeledNumber label="Delay (frames)" value={layer.delayFrames ?? 0} min={0} onCommit={(v) => patchLayer({ delayFrames: Math.max(0, Math.round(v)) })} />

          {(() => {
            const preset = PRESETS.find((p) => p.id === (layer.animation?.enter ?? "fadeIn"));
            if (!preset) return null;
            return (
              <div className="rounded-xl border border-border bg-surface p-3 text-xs text-muted space-y-1">
                <p className="text-white/80 font-medium">{preset.label}</p>
                <p>Duration: {preset.durationFrames} frames</p>
                {preset.spring && (
                  <p>
                    Spring: damping {preset.spring.damping}, stiffness {preset.spring.stiffness}
                  </p>
                )}
              </div>
            );
          })()}
        </>
      )}
    </div>
  );
}
