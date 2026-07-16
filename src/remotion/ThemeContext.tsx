import React, { createContext, useContext } from "react";
import themesJson from "../presets/themes.json";
import motionPacksJson from "../presets/motionPacks.json";
import captionStylesJson from "../presets/captionStyles.json";
import type { CaptionStyle, MotionPack, Theme } from "../types";

const THEMES = themesJson as Theme[];
const MOTION_PACKS = motionPacksJson as MotionPack[];
const CAPTION_STYLES = captionStylesJson as CaptionStyle[];

interface ThemeCtx {
  theme: Theme;
  motionPack: MotionPack;
  captionStyle: CaptionStyle;
}

const Ctx = createContext<ThemeCtx | null>(null);

export const ThemeProvider: React.FC<
  React.PropsWithChildren<{
    themeId: string;
    motionPackId: string;
    captionStyleId: string;
    captionStyleOverride?: Partial<CaptionStyle>;
  }>
> = ({ themeId, motionPackId, captionStyleId, captionStyleOverride, children }) => {
  const theme = THEMES.find((t) => t.id === themeId) ?? THEMES[0];
  const motionPack = MOTION_PACKS.find((m) => m.id === motionPackId) ?? MOTION_PACKS[0];
  const basePreset = CAPTION_STYLES.find((c) => c.id === captionStyleId) ?? CAPTION_STYLES[0];
  const captionStyle = captionStyleOverride ? { ...basePreset, ...captionStyleOverride } : basePreset;
  return <Ctx.Provider value={{ theme, motionPack, captionStyle }}>{children}</Ctx.Provider>;
};

export function useSarionTheme(): ThemeCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useSarionTheme must be used within a ThemeProvider");
  return ctx;
}

export function fontFamilyFor(theme: Theme, which: "heading" | "body"): string {
  const name = which === "heading" ? theme.fontHeading : theme.fontBody;
  return `${name}, Inter, sans-serif`;
}
