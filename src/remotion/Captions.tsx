import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { TranscriptWord } from "../types";
import { useSarionTheme, fontFamilyFor } from "./ThemeContext";
import { classifyEmphasis } from "../engine/emphasis";
import { getPreset } from "./AnimationInterpreter";

interface CaptionWord extends TranscriptWord {
  startFrame: number;
  endFrame: number;
  emphasis: boolean;
}

function groupIntoLines(words: CaptionWord[], maxPerLine: number): CaptionWord[][] {
  const lines: CaptionWord[][] = [];
  let current: CaptionWord[] = [];
  for (const w of words) {
    current.push(w);
    const endsClause = /[.,!?]$/.test(w.word);
    if (current.length >= maxPerLine || endsClause) {
      lines.push(current);
      current = [];
    }
  }
  if (current.length) lines.push(current);
  return lines;
}

const POSITION_TOP: Record<string, number> = { top: 220, center: 860, bottom: 1500 };

/**
 * Fully style-driven karaoke captions — the CaptionStyle preset (font size,
 * colors, emphasis animation, position, words-per-line) is the only thing
 * that changes between "Hormozi" and "Apple Minimal"; this component never
 * branches on which style is active.
 */
export const Captions: React.FC<{ words: TranscriptWord[]; fps: number }> = ({ words, fps }) => {
  const { theme, captionStyle } = useSarionTheme();
  const frame = useCurrentFrame();

  const captionWords: CaptionWord[] = words.map((w) => ({
    ...w,
    startFrame: Math.round(w.start * fps),
    endFrame: Math.round(w.end * fps),
    emphasis: classifyEmphasis(w.word) !== null,
  }));

  const lines = groupIntoLines(captionWords, captionStyle.wordsPerLine);
  const activeLine = lines.find(
    (line) => frame >= line[0].startFrame - 3 && frame <= line[line.length - 1].endFrame + 10
  );
  if (!activeLine) return null;

  const emphasisPreset = getPreset(captionStyle.emphasisAnimation === "scaleGlowPop" ? "scaleGlowPop" : "shakePop");

  return (
    <div
      style={{
        position: "absolute",
        top: POSITION_TOP[captionStyle.position],
        left: 50,
        right: 50,
        display: "flex",
        flexWrap: captionStyle.autoWrap === false ? "nowrap" : "wrap",
        overflow: captionStyle.autoWrap === false ? "hidden" : undefined,
        justifyContent: captionStyle.align === "left" ? "flex-start" : captionStyle.align === "right" ? "flex-end" : "center",
        gap: "0 16px",
        fontFamily: fontFamilyFor(theme, captionStyle.fontFamily),
        fontWeight: captionStyle.fontWeight,
        fontSize: captionStyle.fontSize,
        textAlign: captionStyle.align ?? "center",
        lineHeight: captionStyle.lineHeight ?? 1.1,
        letterSpacing: captionStyle.letterSpacing,
        WebkitTextStroke: captionStyle.strokeColor ? `${captionStyle.strokeWidth ?? 1}px ${captionStyle.strokeColor}` : undefined,
        textShadow: captionStyle.shadow
          ? `${captionStyle.shadow.offsetX}px ${captionStyle.shadow.offsetY}px ${captionStyle.shadow.blur}px ${captionStyle.shadow.color}`
          : undefined,
        backgroundImage: captionStyle.gradient ? `linear-gradient(90deg, ${captionStyle.gradient.from}, ${captionStyle.gradient.to})` : undefined,
        backgroundClip: captionStyle.gradient ? "text" : undefined,
        WebkitBackgroundClip: captionStyle.gradient ? "text" : undefined,
        color: captionStyle.gradient ? "transparent" : undefined,
      }}
    >
      {activeLine.map((w) => (
        <CaptionWordSpan key={`${w.word}-${w.startFrame}`} word={w} emphasisDurationFrames={emphasisPreset?.durationFrames ?? 12} />
      ))}
    </div>
  );
};

const CaptionWordSpan: React.FC<{ word: CaptionWord; emphasisDurationFrames: number }> = ({
  word,
  emphasisDurationFrames,
}) => {
  const { theme, captionStyle } = useSarionTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const local = frame - word.startFrame;
  const isActive = frame >= word.startFrame && frame <= word.endFrame;
  const isFuture = frame < word.startFrame;

  if (!word.emphasis) {
    const enter = spring({ frame: local, fps, config: { damping: 11, stiffness: 260 } });
    const opacity = interpolate(local, [-2, 4], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const scale = interpolate(enter, [0, 1], [0.94, 1]);
    const color = isFuture ? `${captionStyle.normalColor}` : isActive ? theme.colors.text : captionStyle.normalColor;
    return (
      <span style={{ display: "inline-block", opacity, transform: `scale(${scale})`, color }}>{word.word}</span>
    );
  }

  const pop = spring({ frame: local, fps, config: { damping: 8, stiffness: 300 } });
  const opacity = interpolate(local, [-2, 4], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const scale = isFuture ? 0.8 : interpolate(pop, [0, 1], [0.7, 1.25], { extrapolateRight: "clamp" });
  const bounce = isActive ? Math.sin(local / 2.2) * (local < 10 ? 3 : 0) : 0;
  const glow = isActive || (local >= 0 && local < emphasisDurationFrames + 4) ? 1 : 0.4;
  const color = isFuture ? `${captionStyle.emphasisColor}66` : captionStyle.emphasisColor;

  return (
    <span
      style={{
        display: "inline-block",
        opacity,
        transform: `translateY(${-bounce}px) scale(${scale})`,
        color,
        textShadow: `0 0 ${28 * glow}px ${theme.glow.color}`,
      }}
    >
      {word.word}
    </span>
  );
};
