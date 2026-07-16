"use client";
import { RULER_HEIGHT } from "./constants";

interface Props {
  totalFrames: number;
  fps: number;
  pxPerFrame: number;
  onSeek: (frame: number) => void;
}

export function TimelineRuler({ totalFrames, fps, pxPerFrame, onSeek }: Props) {
  const secondWidth = fps * pxPerFrame;
  const seconds = Math.ceil(totalFrames / fps);

  return (
    <div
      className="relative border-b border-border cursor-pointer select-none"
      style={{ height: RULER_HEIGHT, width: totalFrames * pxPerFrame }}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const frame = Math.round((e.clientX - rect.left) / pxPerFrame);
        onSeek(Math.max(0, Math.min(totalFrames, frame)));
      }}
    >
      {Array.from({ length: seconds + 1 }).map((_, s) => (
        <div key={s} className="absolute top-0 bottom-0 border-l border-white/10" style={{ left: s * secondWidth }}>
          <span className="absolute top-0.5 left-1 text-[10px] text-muted tabular-nums">{s}s</span>
        </div>
      ))}
    </div>
  );
}
