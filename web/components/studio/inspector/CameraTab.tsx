"use client";
import type { Scene } from "@engine/types";
import { LabeledSelect } from "./Field";
import { EnableMotionPrompt } from "./EnableMotionPrompt";
import { useMotionDirective } from "./useMotionDirective";
import { STORY_CAMERA_TYPES, CAMERA_SPEEDS, PACE_OPTIONS } from "./constants";

export function CameraTab({ projectId, scene }: { projectId: string; scene: Scene }) {
  const { directive, enableMotion, patchCamera, patch } = useMotionDirective(projectId, scene);

  if (!directive) return <EnableMotionPrompt tabName="Camera" onEnable={enableMotion} />;

  return (
    <div className="flex flex-col gap-4">
      <LabeledSelect
        label="Camera Move"
        value={directive.camera.type}
        options={STORY_CAMERA_TYPES}
        onChange={(type) => patchCamera({ type: type as (typeof STORY_CAMERA_TYPES)[number] })}
      />
      <LabeledSelect
        label="Speed"
        value={directive.camera.speed}
        options={CAMERA_SPEEDS}
        onChange={(speed) => patchCamera({ speed: speed as (typeof CAMERA_SPEEDS)[number] })}
      />
      <LabeledSelect
        label="Pace"
        value={directive.pace}
        options={PACE_OPTIONS}
        onChange={(pace) => patch({ pace: pace as (typeof PACE_OPTIONS)[number] })}
      />
      <p className="text-[11px] text-muted/70 leading-relaxed">
        Push/Pull/Orbit/Tracking/Focus/Zoom/Shake are all real Camera Move values above. Parallax and Perspective
        are automatic consequences of this scene's Depth setting (see the Depth tab), not independent inputs —
        MotionEngine derives them from camera position + depth, it doesn't accept them directly.
      </p>
    </div>
  );
}
