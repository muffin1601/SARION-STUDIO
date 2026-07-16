"use client";
import type { Scene } from "@engine/types";
import type { ParticleEmitterConfig } from "@engine/motion-engine/types";
import { LabeledSelect, LabeledColor, LabeledSlider, LabeledNumber } from "./Field";
import { EnableMotionPrompt } from "./EnableMotionPrompt";
import { useMotionDirective } from "./useMotionDirective";
import { PARTICLE_TYPES } from "./constants";

const DEFAULT_PARTICLES: Omit<ParticleEmitterConfig, "seed"> = {
  type: "glow",
  count: 10,
  originX: 50,
  originY: 50,
  spreadDegrees: 60,
  speed: 120,
  color: "#3EA6FF",
};

export function ParticlesTab({ projectId, scene }: { projectId: string; scene: Scene }) {
  const { directive, enableMotion, patchParticleOverride } = useMotionDirective(projectId, scene);

  if (!directive) return <EnableMotionPrompt tabName="Particles" onEnable={enableMotion} />;

  const p = { ...DEFAULT_PARTICLES, ...directive.particleOverride };

  return (
    <div className="flex flex-col gap-4">
      <LabeledSelect label="Emitter (Type)" value={p.type} options={PARTICLE_TYPES} onChange={(type) => patchParticleOverride({ type: type as typeof p.type })} />
      <LabeledNumber label="Count" value={p.count} min={0} max={200} onCommit={(count) => patchParticleOverride({ count: Math.round(count) })} />
      <LabeledNumber label="Velocity (speed)" value={p.speed} min={0} max={1000} onCommit={(speed) => patchParticleOverride({ speed })} />
      <div className="grid grid-cols-2 gap-2">
        <LabeledNumber label="Spawn Area X (%)" value={p.originX} min={0} max={100} onCommit={(originX) => patchParticleOverride({ originX })} />
        <LabeledNumber label="Spawn Area Y (%)" value={p.originY} min={0} max={100} onCommit={(originY) => patchParticleOverride({ originY })} />
      </div>
      <LabeledSlider label="Spread (0-1 of 360°)" value={p.spreadDegrees / 360} min={0} max={1} onCommit={(v) => patchParticleOverride({ spreadDegrees: Math.round(v * 360) })} />
      <LabeledColor label="Color" value={p.color} onCommit={(color) => patchParticleOverride({ color })} />
      <p className="text-[11px] text-muted/70">
        Blend Mode and per-particle Lifetime aren't real `ParticleEmitterConfig` fields today — lifetime is
        derived internally per particle Type (e.g. "spark" burns out faster than "glow"); pick a Type above to
        change it rather than a raw lifetime number.
      </p>
    </div>
  );
}
