import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import animationPresetsJson from "../presets/animationPresets.json";
import type { AnimationPreset } from "../types";

const PRESETS = animationPresetsJson as AnimationPreset[];

export function getPreset(id: string | undefined): AnimationPreset | undefined {
  if (!id) return undefined;
  return PRESETS.find((p) => p.id === id);
}

interface Props {
  presetId?: string;
  delayFrames?: number;
  glowColor?: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
  /** When true, interpolates each property's range as [to, from] instead of [from, to] —
   * turns any enter preset into its own reverse (exit), reusing preset data instead of
   * authoring a parallel set of exit-only presets. */
  reverse?: boolean;
}

/**
 * Generic driver: reads an AnimationPreset (a list of property ranges) and
 * applies it to `children` via CSS transform/filter. This is the ONLY place
 * that turns preset data into pixels — no scene/component ever hand-writes
 * a keyframe. Add a new look by adding a preset to animationPresets.json,
 * never by editing this file.
 */
export const AnimationInterpreter: React.FC<Props> = ({
  presetId,
  delayFrames = 0,
  glowColor = "rgba(0,200,255,0.9)",
  children,
  style,
  reverse = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const preset = getPreset(presetId);

  if (!preset) return <div style={style}>{children}</div>;

  const localFrame = preset.loop
    ? (frame - delayFrames) % preset.durationFrames
    : frame - delayFrames;

  const progress = preset.spring
    ? spring({
        frame: localFrame,
        fps,
        config: {
          damping: preset.spring.damping,
          stiffness: preset.spring.stiffness,
          mass: preset.spring.mass ?? 1,
        },
      })
    : interpolate(localFrame, [0, preset.durationFrames], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });

  const values: Record<string, number> = {};
  for (const p of preset.properties) {
    values[p.property] = interpolate(progress, [0, 1], reverse ? [p.to, p.from] : [p.from, p.to], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }

  const scale = values.scale ?? 1;
  const opacity = values.opacity ?? 1;
  const translateX = values.translateX ?? 0;
  const translateY = values.translateY ?? 0;
  const rotate = values.rotate ?? 0;
  const blur = values.blur ?? 0;
  const glow = values.glow ?? 0;

  return (
    <div
      style={{
        opacity,
        transform: `translate(${translateX}%, ${translateY}px) scale(${scale}) rotate(${rotate}deg)`,
        filter: [
          blur ? `blur(${blur}px)` : "",
          glow ? `drop-shadow(0 0 ${glow * 30}px ${glowColor})` : "",
        ]
          .filter(Boolean)
          .join(" ") || undefined,
        ...style,
      }}
    >
      {children}
    </div>
  );
};
