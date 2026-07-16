"use client";
import type { Scene } from "@engine/types";
import type { LightSource } from "@engine/motion-engine/types";
import { LabeledSelect, LabeledColor, LabeledSlider, LabeledNumber } from "./Field";
import { EnableMotionPrompt } from "./EnableMotionPrompt";
import { useMotionDirective } from "./useMotionDirective";
import { LIGHT_TYPES } from "./constants";

const DEFAULT_LIGHT: LightSource = { type: "ambient", color: "#3EA6FF", intensity: 0.5 };

export function LightingTab({ projectId, scene }: { projectId: string; scene: Scene }) {
  const { directive, enableMotion, patchLightingOverride } = useMotionDirective(projectId, scene);

  if (!directive) return <EnableMotionPrompt tabName="Lighting" onEnable={enableMotion} />;

  const light: LightSource = { ...DEFAULT_LIGHT, ...directive.lightingOverride };
  const needsXY = light.type === "spot" || light.type === "gradient";
  const needsAngle = light.type === "directional" || light.type === "rim";

  return (
    <div className="flex flex-col gap-4">
      <LabeledSelect label="Light Type" value={light.type} options={LIGHT_TYPES} onChange={(type) => patchLightingOverride({ type: type as typeof light.type })} />
      <LabeledColor label="Color" value={light.color} onCommit={(color) => patchLightingOverride({ color })} />
      <LabeledSlider label="Intensity" value={light.intensity} min={0} max={1} onCommit={(intensity) => patchLightingOverride({ intensity })} />
      {needsXY && (
        <div className="grid grid-cols-2 gap-2">
          <LabeledNumber label="X (%)" value={light.x ?? 50} min={0} max={100} onCommit={(x) => patchLightingOverride({ x })} />
          <LabeledNumber label="Y (%)" value={light.y ?? 50} min={0} max={100} onCommit={(y) => patchLightingOverride({ y })} />
        </div>
      )}
      {needsAngle && <LabeledNumber label="Direction (angle, deg)" value={light.angle ?? 45} min={0} max={360} onCommit={(angle) => patchLightingOverride({ angle })} />}
      <p className="text-[11px] text-muted/70">
        "Bloom" and "Glow" are selectable Light Types above (they compose their own filter/drop-shadow CSS) rather
        than separate always-on channels — this matches how `LightingEngine.evaluateLight` actually renders each type.
      </p>
    </div>
  );
}
