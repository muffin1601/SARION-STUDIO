import React from "react";
import { AbsoluteFill, Composition } from "remotion";
import { GenericComposition } from "@engine/remotion/GenericComposition";
import { frameSize } from "@engine/types";
import type { ProjectConfig, TranscriptWord } from "@engine/types";

/**
 * A SECOND, additive Remotion root — used only by the web app's preview
 * (@remotion/player) and export (@remotion/renderer) for ANY project the
 * wizard creates. It reuses `GenericComposition` completely unmodified
 * (Phase 1) via `calculateMetadata`, which reads size/fps/duration from
 * whatever `config` is passed as inputProps at render time — no project is
 * hardcoded, unlike `src/remotion/Root.tsx`'s static `PROJECTS` array (which
 * this file does not touch or replace).
 */
const EMPTY_CONFIG: ProjectConfig = {
  meta: {
    id: "placeholder",
    name: "placeholder",
    format: "short",
    aspectRatio: "9:16",
    fps: 30,
    resolution: "1080p",
    themeId: "sarion",
    motionPackId: "premium-motion",
    captionStyleId: "sarion",
  },
  scenes: [],
  audio: { voiceoverFile: "voiceover.mp3", sfxCues: [] },
};

interface DynamicCompositionProps extends Record<string, unknown> {
  config: ProjectConfig;
  transcriptWords: TranscriptWord[];
  watermarkText?: string;
}

/** Wraps the unmodified GenericComposition with an optional watermark overlay — a NEW layer this file owns, not a change to GenericComposition itself. */
export const DynamicComposition: React.FC<DynamicCompositionProps> = ({ config, transcriptWords, watermarkText }) => (
  <AbsoluteFill>
    <GenericComposition config={config} transcriptWords={transcriptWords} />
    {watermarkText && (
      <div
        style={{
          position: "absolute",
          bottom: 24,
          right: 24,
          color: "rgba(255,255,255,0.55)",
          fontFamily: "Inter, sans-serif",
          fontWeight: 600,
          fontSize: 22,
          textShadow: "0 2px 8px rgba(0,0,0,0.6)",
          letterSpacing: 0.5,
        }}
      >
        {watermarkText}
      </div>
    )}
  </AbsoluteFill>
);

export const DynamicRoot: React.FC = () => {
  return (
    <Composition
      id="dynamic"
      component={DynamicComposition}
      durationInFrames={30}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{ config: EMPTY_CONFIG, transcriptWords: [] as TranscriptWord[], watermarkText: undefined }}
      calculateMetadata={async ({ props }: { props: DynamicCompositionProps }) => {
        const config = props.config as ProjectConfig;
        const { width, height } = frameSize(config.meta);
        const lastScene = config.scenes[config.scenes.length - 1];
        const durationInFrames = lastScene ? lastScene.startFrame + lastScene.durationFrames : 30;
        return { width, height, fps: config.meta.fps, durationInFrames };
      }}
    />
  );
};
