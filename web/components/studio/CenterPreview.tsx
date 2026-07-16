"use client";
import { useEffect, useRef, useState } from "react";
import type { PlayerRef, CallbackListener } from "@remotion/player";
import { ZoomIn, ZoomOut, Maximize2, Grid3x3, Square, RotateCcw, Clapperboard } from "lucide-react";
import type { ProjectConfig, TranscriptWord } from "@engine/types";
import { PreviewPlayer } from "@/components/remotion/PreviewPlayer";
import { useEditorStore } from "@/lib/stores/editorStore";
import { cn } from "@/lib/utils";
import styles from "./CenterPreview.module.css";

const SPEEDS = [0.25, 0.5, 1, 1.5, 2];

export function CenterPreview({ config, transcriptWords }: { config: ProjectConfig; transcriptWords: TranscriptWord[] }) {
  const playerRef = useRef<PlayerRef>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [showGrid, setShowGrid] = useState(false);
  const [showSafeArea, setShowSafeArea] = useState(false);
  const [cinemaMode, setCinemaMode] = useState(false);
  const [speed, setSpeed] = useState(1);

  const setCurrentFrame = useEditorStore((s) => s.setCurrentFrame);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const setIsPlaying = useEditorStore((s) => s.setIsPlaying);

  // Store -> player: external seeks (timeline click, scene select) drive the player. This
  // reads `currentFrame` via a raw store subscription rather than the `useEditorStore(s =>
  // s.currentFrame)` hook on purpose — that value is only ever consumed inside this effect,
  // never in JSX, but the hook form would still re-render this entire toolbar (and every
  // button in it) on every playback frame tick. Subscribing outside React's render cycle
  // gets the same sync behavior with zero re-renders during normal playback.
  useEffect(() => {
    const unsubscribe = useEditorStore.subscribe((state, prevState) => {
      if (state.currentFrame === prevState.currentFrame) return;
      const player = playerRef.current;
      if (!player) return;
      if (Math.abs(player.getCurrentFrame() - state.currentFrame) > 1) {
        player.seekTo(state.currentFrame);
      }
    });
    return unsubscribe;
  }, []);

  // Player -> store: playback drives the timeline playhead.
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    const onFrameUpdate: CallbackListener<"frameupdate"> = (e) => setCurrentFrame(e.detail.frame);
    player.addEventListener("frameupdate", onFrameUpdate);
    return () => player.removeEventListener("frameupdate", onFrameUpdate);
  }, [setCurrentFrame]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    if (isPlaying) player.play();
    else player.pause();
  }, [isPlaying]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    player.addEventListener("play", onPlay);
    player.addEventListener("pause", onPause);
    return () => {
      player.removeEventListener("play", onPlay);
      player.removeEventListener("pause", onPause);
    };
  }, [setIsPlaying]);

  function toggleFullscreen() {
    if (!viewportRef.current) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else viewportRef.current.requestFullscreen();
  }

  return (
    <div className={styles.root}>
      <div className={cn(styles.toolbar, cinemaMode && styles.toolbarHidden)}>
        <div className={styles.group}>
          <button className={styles.iconButton} onClick={() => setZoom((z) => Math.max(0.25, z - 0.25))}>
            <ZoomOut size={15} />
          </button>
          <span className={styles.readout}>{Math.round(zoom * 100)}%</span>
          <button className={styles.iconButton} onClick={() => setZoom((z) => Math.min(3, z + 0.25))}>
            <ZoomIn size={15} />
          </button>
          <button className={styles.iconButton} onClick={() => setZoom(1)} title="Reset zoom">
            <RotateCcw size={14} />
          </button>
        </div>

        <div className={styles.group}>
          <select className={styles.speedSelect} value={speed} onChange={(e) => setSpeed(parseFloat(e.target.value))} title="Playback speed">
            {SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s}x
              </option>
            ))}
          </select>
          <button className={cn(styles.iconButton, showGrid && styles.iconButtonActive)} onClick={() => setShowGrid((v) => !v)} title="Grid">
            <Grid3x3 size={15} />
          </button>
          <button className={cn(styles.iconButton, showSafeArea && styles.iconButtonActive)} onClick={() => setShowSafeArea((v) => !v)} title="Safe area">
            <Square size={15} />
          </button>
          <button className={cn(styles.iconButton, cinemaMode && styles.iconButtonActive)} onClick={() => setCinemaMode((v) => !v)} title="Cinema mode">
            <Clapperboard size={15} />
          </button>
          <button className={styles.iconButton} onClick={toggleFullscreen} title="Fullscreen">
            <Maximize2 size={15} />
          </button>
        </div>
      </div>

      <div
        ref={viewportRef}
        className={cn(styles.viewport, cinemaMode && styles.cinemaViewport)}
        onDoubleClick={() => setCinemaMode((v) => !v)}
      >
        <div className={styles.frameWrap} style={{ transform: `scale(${zoom})`, transformOrigin: "center", width: 380 }}>
          <PreviewPlayer config={config} transcriptWords={transcriptWords} playerRef={playerRef} maxWidth={380} playbackRate={speed} showControls={!cinemaMode} />
          {showGrid && <div className={styles.grid} />}
          {showSafeArea && <div className={styles.safeArea} />}
        </div>
      </div>
    </div>
  );
}
