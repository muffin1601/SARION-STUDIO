"use client";
import { ReactNode } from "react";
import { TRACK_HEIGHT } from "./constants";

export function TrackRow({ label, width, children }: { label: string; width: number; children: ReactNode }) {
  return (
    <div className="flex border-b border-white/5">
      <div className="w-28 shrink-0 sticky left-0 z-10 bg-background/95 backdrop-blur border-r border-border flex items-center px-3">
        <span className="text-[11px] text-muted font-medium uppercase tracking-wide">{label}</span>
      </div>
      <div className="relative" style={{ width, height: TRACK_HEIGHT }}>
        {children}
      </div>
    </div>
  );
}
