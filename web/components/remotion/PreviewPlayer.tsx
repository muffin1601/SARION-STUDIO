"use client";
import { useRef, useEffect } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import { DynamicComposition } from "@/composition-root/DynamicRoot";
import type { ProjectConfig, TranscriptWord } from "@engine/types";
import { frameSize } from "@engine/types";

interface Props {
  config: ProjectConfig;
  transcriptWords: TranscriptWord[];
  playerRef?: React.RefObject<PlayerRef>;
  watermarkText?: string;
  /** Caps the rendered width — omit to fill the parent container (used inside the Studio editor). */
  maxWidth?: number;
  showControls?: boolean;
  className?: string;
  playbackRate?: number;
}

/**
 * The REAL Remotion preview — renders the exact, unmodified
 * `GenericComposition` (Phase 1) via `@remotion/player`, driven by the
 * project's real project.config.json. This is not a video mockup; scrubbing
 * this timeline scrubs the actual composition the exporter will render.
 */
export function PreviewPlayer({ config, transcriptWords, playerRef, watermarkText, maxWidth, showControls = true, className, playbackRate }: Props) {
  const internalRef = useRef<PlayerRef>(null);
  const ref = playerRef ?? internalRef;

  const { width, height } = frameSize(config.meta);
  const lastScene = config.scenes[config.scenes.length - 1];
  const durationInFrames = lastScene ? lastScene.startFrame + lastScene.durationFrames : 30;

  return (
    <div
      className={`rounded-2xl overflow-hidden border border-border bg-black ${className ?? ""}`}
      style={{ maxWidth: maxWidth ?? "100%", width: "100%", margin: "0 auto" }}
    >
      <Player
        ref={ref}
        component={DynamicComposition}
        inputProps={{ config, transcriptWords, watermarkText }}
        durationInFrames={durationInFrames}
        fps={config.meta.fps}
        compositionWidth={width}
        compositionHeight={height}
        style={{ width: "100%" }}
        controls={showControls}
        playbackRate={playbackRate}
        loop
        clickToPlay
      />
    </div>
  );
}
