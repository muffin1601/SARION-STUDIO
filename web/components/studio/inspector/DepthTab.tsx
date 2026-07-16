"use client";
import type { Scene } from "@engine/types";
import { LabeledSelect } from "./Field";
import { EnableMotionPrompt } from "./EnableMotionPrompt";
import { useMotionDirective } from "./useMotionDirective";
import { DEPTH_LAYERS } from "./constants";

const BLUR_PX: Record<(typeof DEPTH_LAYERS)[number], number> = { near: 0, mid: 2, far: 6 };

export function DepthTab({ projectId, scene }: { projectId: string; scene: Scene }) {
  const { directive, enableMotion, patchDepthOverride } = useMotionDirective(projectId, scene);

  if (!directive) return <EnableMotionPrompt tabName="Depth" onEnable={enableMotion} />;

  const depth = directive.depthOverride ?? (directive.motion.intensity === "bold" ? "near" : directive.motion.intensity === "subtle" ? "far" : "mid");

  return (
    <div className="flex flex-col gap-4">
      <LabeledSelect
        label="Depth Layer"
        value={depth}
        options={DEPTH_LAYERS}
        onChange={(v) => patchDepthOverride(v as (typeof DEPTH_LAYERS)[number])}
      />
      <div className="rounded-xl border border-border bg-surface p-3 text-xs text-muted">
        <p>Rendered blur for this layer: {BLUR_PX[depth]}px</p>
        <p className="mt-1">
          Depth also drives Parallax (camera-relative drift) and Perspective scale automatically via
          `DepthEngine`/`ParallaxEngine` — those aren't separate dials, they're direct functions of the value above.
        </p>
      </div>
    </div>
  );
}
