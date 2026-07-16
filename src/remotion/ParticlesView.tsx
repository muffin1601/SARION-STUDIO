import React from "react";
import type { ParticleInstance } from "../motion-engine/types";

/** Renders a set of already-evaluated particle instances (from `ParticleEngine.evaluateEmitter`)
 * as absolutely-positioned glowing dots. Shared by `Scene.tsx`'s motion-directive-level
 * particles and `LayerRenderer.tsx`'s `particles` LayerType — one render path, two callers. */
export const ParticlesView: React.FC<{ particles: ParticleInstance[]; color?: string }> = ({ particles, color = "#3EA6FF" }) => (
  <>
    {particles.map((p) => (
      <div
        key={p.id}
        style={{
          position: "absolute",
          left: `${p.x}%`,
          top: `${p.y}%`,
          width: 10 * p.scale,
          height: 10 * p.scale,
          borderRadius: "50%",
          background: color,
          opacity: p.opacity,
          transform: `rotate(${p.rotation}deg)`,
          boxShadow: `0 0 12px ${color}cc`,
        }}
      />
    ))}
  </>
);
