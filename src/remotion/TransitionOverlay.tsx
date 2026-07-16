import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { getPreset } from "./AnimationInterpreter";
import { useSarionTheme } from "./ThemeContext";

/**
 * Renders a scene-transition preset (by id) as a full-frame overlay. Driven
 * entirely by the preset's declared properties — flashWhite/swipeLeft/maskReveal
 * are just data shapes, not bespoke components.
 */
export const TransitionOverlay: React.FC<{ presetId: string }> = ({ presetId }) => {
  const frame = useCurrentFrame();
  const { theme } = useSarionTheme();
  const preset = getPreset(presetId);
  if (!preset || frame > preset.durationFrames) return null;

  const p = frame / preset.durationFrames;
  const opacityProp = preset.properties.find((prop) => prop.property === "opacity");
  const translateXProp = preset.properties.find((prop) => prop.property === "translateX");
  const scaleProp = preset.properties.find((prop) => prop.property === "scale");

  if (opacityProp) {
    const opacity = interpolate(p, [0, 1], [opacityProp.from, opacityProp.to]);
    return <AbsoluteFill style={{ backgroundColor: "white", opacity, mixBlendMode: "screen" }} />;
  }
  if (translateXProp) {
    const translate = interpolate(p, [0, 1], [translateXProp.from, translateXProp.to]);
    return (
      <AbsoluteFill
        style={{ background: theme.colors.background, transform: `translateX(${translate}%)` }}
      />
    );
  }
  if (scaleProp) {
    const size = interpolate(p, [0, 1], [0, 150]);
    return <AbsoluteFill style={{ background: "black", clipPath: `circle(${100 - size}% at 50% 50%)` }} />;
  }
  return null;
};
