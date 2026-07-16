"use client";
import type { Scene } from "@engine/types";
import type { PhysicsBody } from "@engine/motion-engine/types";
import { LabeledNumber } from "./Field";
import { EnableMotionPrompt } from "./EnableMotionPrompt";
import { useMotionDirective } from "./useMotionDirective";

const DEFAULT_PHYSICS: PhysicsBody = { mass: 1, drag: 0.1, gravity: 500, elasticity: 0.4, velocity: { x: 0, y: 0, z: 0 } };

export function PhysicsTab({ projectId, scene }: { projectId: string; scene: Scene }) {
  const { directive, enableMotion, patchPhysicsOverride } = useMotionDirective(projectId, scene);

  if (!directive) return <EnableMotionPrompt tabName="Physics" onEnable={enableMotion} />;

  const physics: PhysicsBody = { ...DEFAULT_PHYSICS, ...directive.physicsOverride, velocity: { ...DEFAULT_PHYSICS.velocity, ...directive.physicsOverride?.velocity } };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[11px] text-muted/70">
        Physics only affects keyframes using the "physics" easing curve (a critically-damped settle — used by
        this scene's data-pop/overshoot animations). Mass/Drag/Gravity map directly into that spring's
        mass/damping/stiffness; there's no free-body simulation elsewhere in the renderer to attach Velocity to,
        so it's tracked here for the Story/Motion Engine's own bookkeeping rather than rendered directly.
      </p>
      <LabeledNumber label="Mass" value={physics.mass} min={0.1} max={10} step={0.1} onCommit={(mass) => patchPhysicsOverride({ mass })} />
      <LabeledNumber label="Gravity" value={physics.gravity} min={0} max={2000} onCommit={(gravity) => patchPhysicsOverride({ gravity })} />
      <LabeledNumber label="Drag" value={physics.drag} min={0} max={1} step={0.01} onCommit={(drag) => patchPhysicsOverride({ drag })} />
      <LabeledNumber label="Bounce (elasticity)" value={physics.elasticity} min={0} max={0.95} step={0.01} onCommit={(elasticity) => patchPhysicsOverride({ elasticity })} />
      <div className="grid grid-cols-3 gap-2">
        <LabeledNumber
          label="Velocity X"
          value={physics.velocity?.x ?? 0}
          onCommit={(x) => patchPhysicsOverride({ velocity: { x, y: physics.velocity?.y ?? 0, z: physics.velocity?.z ?? 0 } })}
        />
        <LabeledNumber
          label="Velocity Y"
          value={physics.velocity?.y ?? 0}
          onCommit={(y) => patchPhysicsOverride({ velocity: { x: physics.velocity?.x ?? 0, y, z: physics.velocity?.z ?? 0 } })}
        />
        <LabeledNumber
          label="Velocity Z"
          value={physics.velocity?.z ?? 0}
          onCommit={(z) => patchPhysicsOverride({ velocity: { x: physics.velocity?.x ?? 0, y: physics.velocity?.y ?? 0, z } })}
        />
      </div>
    </div>
  );
}
