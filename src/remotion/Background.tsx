import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { useSarionTheme } from "./ThemeContext";

/** Theme-driven animated background — mesh / grid / particles / solid, never a static frame. */
export const Background: React.FC = () => {
  const frame = useCurrentFrame();
  const { theme } = useSarionTheme();
  const gridShift = (frame * 0.4) % 80;
  const particleY = (frame * 1.5) % 1920;

  return (
    <AbsoluteFill style={{ backgroundColor: theme.colors.background, overflow: "hidden" }}>
      {(theme.backgroundStyle === "mesh" || theme.backgroundStyle === "particles") && (
        <AbsoluteFill
          style={{
            background: `radial-gradient(circle at 30% 20%, ${theme.colors.primary}33, transparent 60%), radial-gradient(circle at 70% 80%, ${theme.colors.accent}2e, transparent 55%)`,
          }}
        />
      )}
      {theme.backgroundStyle === "grid" && (
        <AbsoluteFill
          style={{
            backgroundImage: `linear-gradient(${theme.colors.primary}14 1px, transparent 1px), linear-gradient(90deg, ${theme.colors.primary}14 1px, transparent 1px)`,
            backgroundSize: "80px 80px",
            backgroundPosition: `0 ${gridShift}px`,
          }}
        />
      )}
      {theme.backgroundStyle === "particles" &&
        Array.from({ length: 16 }).map((_, i) => {
          const x = (i * 61) % 1080;
          const y = (particleY + i * 130) % 1920;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: x,
                top: y,
                width: 3,
                height: 3,
                borderRadius: "50%",
                background: theme.colors.accent,
                boxShadow: `0 0 8px ${theme.colors.accent}`,
              }}
            />
          );
        })}
    </AbsoluteFill>
  );
};
