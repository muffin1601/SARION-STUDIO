import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { planBeat, evaluateFrame } from "../MotionEngine";
import type { MotionDirective } from "../types";

/**
 * A self-contained proof that the Motion Engine actually drives pixels —
 * NOT wired into the existing `sarion-ai-comparison` composition or any
 * existing `src/remotion/*` component. Registered as its own, additional
 * `<Composition>` in Root.tsx (one new line) so the current rendering
 * pipeline is provably untouched: this file could be deleted and nothing
 * about the existing renderer would notice.
 *
 * Demonstrates, in one 5-second beat: a "push" camera move (Story Engine
 * would supply this via a real Beat.camera), a heroReveal animation graph
 * (anticipation -> spring overshoot -> settle), glow particles, depth-of-field
 * blur on a background layer, and a light sweep — all from MotionEngine's
 * two-call API (`planBeat` once, `evaluateFrame` every frame).
 */
const DIRECTIVE: MotionDirective = {
  camera: { type: "push", speed: "medium" },
  motion: { animationPresetId: "scaleGlowPop", intensity: "bold" },
  pace: "medium",
  durationFrames: 150,
};

export const CinematicDemo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const plan = useMemo(() => planBeat(DIRECTIVE, 7), []);
  const heroFrame = evaluateFrame(plan, frame, fps);

  const backgroundDirective: MotionDirective = { ...DIRECTIVE, motion: { animationPresetId: "fadeIn", intensity: "subtle" } };
  const backgroundPlan = useMemo(() => planBeat({ ...backgroundDirective, camera: { type: "static", speed: "slow" } }, 3), []);
  const bgFrame = evaluateFrame(backgroundPlan, frame, fps);

  return (
    <AbsoluteFill style={{ backgroundColor: "#050810", overflow: "hidden" }}>
      {/* Far background layer — depth-of-field blur from FocusEngine since the camera's focus sits on the hero card, not here */}
      <AbsoluteFill
        style={{
          transform: heroFrame.cameraTransform,
          filter: bgFrame.layerFilter,
          background: bgFrame.lightingCss.background,
        }}
      >
        <AbsoluteFill
          style={{
            background: "radial-gradient(circle at 30% 70%, rgba(0,120,255,0.25), transparent 60%)",
          }}
        />
      </AbsoluteFill>

      {/* Hero card — the layer the virtual camera pushes toward */}
      <AbsoluteFill style={{ transform: heroFrame.cameraTransform, alignItems: "center", justifyContent: "center" }}>
        <div
          style={{
            transform: heroFrame.layerTransform,
            filter: heroFrame.layerFilter,
            opacity: heroFrame.layerOpacity,
            zIndex: heroFrame.zIndex,
            width: 420,
            height: 260,
            borderRadius: 28,
            background: "rgba(255,255,255,0.06)",
            border: "1px solid rgba(255,255,255,0.15)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "white",
            fontFamily: "Poppins, Inter, sans-serif",
            fontWeight: 800,
            fontSize: 40,
          }}
        >
          MOTION ENGINE
        </div>

        {/* Particle emitter — glow particles from the heroReveal animation graph */}
        {heroFrame.particles.map((p) => (
          <div
            key={p.id}
            style={{
              position: "absolute",
              left: `${p.x}%`,
              top: `${p.y}%`,
              width: 10 * p.scale,
              height: 10 * p.scale,
              borderRadius: "50%",
              background: "#3EA6FF",
              opacity: p.opacity,
              transform: `rotate(${p.rotation}deg)`,
              boxShadow: "0 0 12px rgba(0,180,255,0.8)",
            }}
          />
        ))}
      </AbsoluteFill>

      {/* Lighting sweep overlay */}
      <AbsoluteFill style={{ background: heroFrame.lightingCss.background, mixBlendMode: "screen" }} />
    </AbsoluteFill>
  );
};
