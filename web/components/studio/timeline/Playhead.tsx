"use client";
import { RULER_HEIGHT } from "./constants";

export function Playhead({ frame, pxPerFrame, trackAreaHeight }: { frame: number; pxPerFrame: number; trackAreaHeight: number }) {
  return (
    <div
      className="absolute top-0 z-20 pointer-events-none"
      style={{ left: frame * pxPerFrame, height: RULER_HEIGHT + trackAreaHeight }}
    >
      <div className="w-2.5 h-2.5 -ml-[5px] rounded-sm bg-accent shadow-glow" />
      <div className="w-px bg-accent" style={{ height: RULER_HEIGHT + trackAreaHeight - 10 }} />
    </div>
  );
}
