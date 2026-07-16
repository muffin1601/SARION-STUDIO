"use client";
import { useRef, useState } from "react";
import { Scissors, Copy, Trash2 } from "lucide-react";
import type { Scene } from "@engine/types";
import { cn } from "@/lib/utils";
import { ContextMenu, useContextMenu } from "@/components/ui/ContextMenu";
import { ROLE_COLOR, TRACK_HEIGHT } from "./constants";

interface Props {
  scene: Scene;
  index: number;
  pxPerFrame: number;
  isSelected: boolean;
  onSelect: () => void;
  onResizeCommit: (newDurationFrames: number) => void;
  onDragStart: (index: number) => void;
  onDragOverClip: (index: number) => void;
  onDrop: () => void;
  isDragTarget: boolean;
  onSplit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

export function SceneClip({
  scene,
  index,
  pxPerFrame,
  isSelected,
  onSelect,
  onResizeCommit,
  onDragStart,
  onDragOverClip,
  onDrop,
  isDragTarget,
  onSplit,
  onDuplicate,
  onDelete,
}: Props) {
  const contextMenu = useContextMenu();
  const [previewWidth, setPreviewWidth] = useState<number | null>(null);
  const resizing = useRef<{ startX: number; startDuration: number } | null>(null);

  const width = previewWidth ?? scene.durationFrames * pxPerFrame;

  function handleResizePointerDown(e: React.PointerEvent) {
    e.stopPropagation();
    e.preventDefault();
    (e.target as Element).setPointerCapture(e.pointerId);
    resizing.current = { startX: e.clientX, startDuration: scene.durationFrames };

    function onMove(ev: PointerEvent) {
      if (!resizing.current) return;
      const deltaFrames = Math.round((ev.clientX - resizing.current.startX) / pxPerFrame);
      const next = Math.max(3, resizing.current.startDuration + deltaFrames);
      setPreviewWidth(next * pxPerFrame);
    }
    function onUp(ev: PointerEvent) {
      if (!resizing.current) return;
      const deltaFrames = Math.round((ev.clientX - resizing.current.startX) / pxPerFrame);
      const next = Math.max(3, resizing.current.startDuration + deltaFrames);
      resizing.current = null;
      setPreviewWidth(null);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      if (next !== scene.durationFrames) onResizeCommit(next);
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  return (
    <div
      draggable
      onDragStart={() => onDragStart(index)}
      onDragOver={(e) => {
        e.preventDefault();
        onDragOverClip(index);
      }}
      onDrop={(e) => {
        e.preventDefault();
        onDrop();
      }}
      onClick={onSelect}
      onContextMenu={(e) => {
        onSelect();
        contextMenu.onContextMenu(e);
      }}
      className={cn(
        "group absolute top-1 rounded-lg border overflow-hidden cursor-grab active:cursor-grabbing transition-shadow",
        ROLE_COLOR[scene.role] ?? "bg-white/20 border-white/30",
        isSelected ? "ring-2 ring-white shadow-glow z-10" : "ring-0",
        isDragTarget && "ring-2 ring-dashed ring-accent"
      )}
      style={{ left: scene.startFrame * pxPerFrame, width, height: TRACK_HEIGHT - 8 }}
      title={`${scene.headline} (${scene.role})`}
    >
      <div className="px-2 py-1 h-full flex flex-col justify-center overflow-hidden pointer-events-none">
        <span className="text-[10px] uppercase tracking-wide text-white/70">{scene.role}</span>
        <span className="text-xs text-white truncate font-medium">{scene.headline}</span>
      </div>
      <div
        onPointerDown={handleResizePointerDown}
        className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize bg-white/0 group-hover:bg-white/20"
      />
      <ContextMenu
        point={contextMenu.point}
        onClose={contextMenu.close}
        items={[
          { label: "Split at playhead", icon: Scissors, onSelect: onSplit },
          { label: "Duplicate", icon: Copy, onSelect: onDuplicate },
          { label: "Delete", icon: Trash2, danger: true, onSelect: onDelete },
        ]}
      />
    </div>
  );
}
