"use client";
import animationPresets from "@engine/presets/animationPresets.json";
import type { ProjectConfig, Scene } from "@engine/types";
import { api } from "@/lib/api";
import { useEditorStore } from "@/lib/stores/editorStore";
import { useToast } from "@/components/ui/Toast";
import { LabeledSelect } from "./Field";
import { LayerPicker } from "./LayerPicker";
import { useSelectedLayer } from "./useSelectedLayer";
import { ANIMATION_PRESET_IDS } from "./constants";

const PRESETS = animationPresets as Array<{
  id: string;
  label: string;
  durationFrames: number;
  properties: Array<{ property: string; from: number; to: number }>;
  loop?: boolean;
}>;

export function AnimationTab({ projectId, scene }: { projectId: string; scene: Scene }) {
  const applyConfig = useEditorStore((s) => s.applyConfig);
  const toast = useToast();
  const { layer, layers, selectLayerId } = useSelectedLayer(scene);

  async function patchLayer(patch: Parameters<typeof api.updateLayer>[3]) {
    if (!layer) return;
    try {
      const { config } = await api.updateLayer(projectId, scene.id, layer.id, patch);
      applyConfig(config as ProjectConfig);
    } catch (err) {
      toast.push({ variant: "error", title: "Couldn't update exit animation", description: err instanceof Error ? err.message : undefined });
    }
  }

  const exitPreset = layer ? PRESETS.find((p) => p.id === layer.animation?.exit) : undefined;

  return (
    <div className="flex flex-col gap-4">
      <LayerPicker layers={layers} layerId={layer?.id ?? ""} onChange={selectLayerId} />
      {layer && (
        <>
          <LabeledSelect
            label="Exit animation"
            value={layer.animation?.exit ?? "fadeIn"}
            options={ANIMATION_PRESET_IDS}
            onChange={(v) => patchLayer({ animation: { ...layer.animation, exit: v } })}
          />

          {exitPreset && (
            <div className="rounded-xl border border-border bg-surface p-3 text-xs text-muted space-y-1.5">
              <p className="text-white/80 font-medium">{exitPreset.label} — property curves</p>
              {exitPreset.properties.map((p) => (
                <p key={p.property}>
                  {p.property}: {p.from} → {p.to}
                </p>
              ))}
              {exitPreset.loop && <p className="text-primary">Loops continuously</p>}
            </div>
          )}

          <p className="text-[11px] text-muted/70 leading-relaxed">
            Property Animation's visual keyframe/bezier curve editor is a separate, larger effort (no engine here
            stores arbitrary per-property keyframe arrays yet) — this tab lets you choose and inspect the real
            spring/preset-driven curves the renderer already runs.
          </p>
        </>
      )}
    </div>
  );
}
