"use client";
import type { Scene } from "@engine/types";
import type { EffectConfig } from "@engine/motion-engine/types";
import { Button } from "@/components/ui/Button";
import { Trash2, Plus } from "lucide-react";
import { LabeledSelect, LabeledSlider } from "./Field";
import { EnableMotionPrompt } from "./EnableMotionPrompt";
import { useMotionDirective } from "./useMotionDirective";
import { EFFECT_TYPES } from "./constants";

export function EffectsTab({ projectId, scene }: { projectId: string; scene: Scene }) {
  const { directive, enableMotion, patchEffects } = useMotionDirective(projectId, scene);
  const effects = scene.effects ?? [];

  // `evaluateFrame`'s `postEffects` param is only ever called from Scene.tsx's motion-engine
  // branch, so effects have no rendering path at all without a directive on this scene too.
  if (!directive) return <EnableMotionPrompt tabName="Effects" onEnable={enableMotion} />;

  function updateEffect(index: number, patch: Partial<EffectConfig>) {
    patchEffects(effects.map((e, i) => (i === index ? { ...e, ...patch } : e)));
  }

  function removeEffect(index: number) {
    patchEffects(effects.filter((_, i) => i !== index));
  }

  function addEffect() {
    const used = new Set(effects.map((e) => e.type));
    const nextType = EFFECT_TYPES.find((t) => !used.has(t)) ?? EFFECT_TYPES[0];
    patchEffects([...effects, { type: nextType, intensity: 0.5 }]);
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[11px] text-muted/70">
        Motion Blur, Chromatic Aberration, Bloom, Noise, Film Grain, Glass (Refraction), Lens Flare, and Vignette
        are all real `EffectType` values — added here, they're passed as `postEffects` straight into
        `evaluateFrame`, which composites their CSS filter into this scene's rendered output.
      </p>

      {effects.map((effect, i) => (
        <div key={i} className="rounded-xl border border-border bg-surface p-3 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <LabeledSelect label="Type" value={effect.type} options={EFFECT_TYPES} onChange={(type) => updateEffect(i, { type: type as EffectConfig["type"] })} />
            <Button size="icon" variant="ghost" onClick={() => removeEffect(i)} className="mt-4">
              <Trash2 className="h-3.5 w-3.5 text-danger" />
            </Button>
          </div>
          <LabeledSlider label="Intensity" value={effect.intensity} min={0} max={1} onCommit={(intensity) => updateEffect(i, { intensity })} />
        </div>
      ))}

      <Button size="sm" variant="secondary" onClick={addEffect}>
        <Plus className="h-3.5 w-3.5" /> Add Effect
      </Button>
    </div>
  );
}
