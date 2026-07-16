"use client";
import { useMemo, useState } from "react";
import { ZoomIn, ZoomOut, Scissors, Copy, Trash2, Magnet, Clapperboard } from "lucide-react";
import { useEditorStore } from "@/lib/stores/editorStore";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { EmptyState } from "@/components/shell/EmptyState";
import { TimelineRuler } from "./timeline/TimelineRuler";
import { PlayheadTrack } from "./timeline/PlayheadTrack";
import { TrackRow } from "./timeline/TrackRow";
import { SceneClip } from "./timeline/SceneClip";
import { RULER_HEIGHT, TRACK_HEIGHT } from "./timeline/constants";

export function BottomTimeline({ projectId }: { projectId: string }) {
  const config = useEditorStore((s) => s.config);
  const applyConfig = useEditorStore((s) => s.applyConfig);
  const selectedSceneId = useEditorStore((s) => s.selectedSceneId);
  const selectScene = useEditorStore((s) => s.selectScene);
  const setCurrentFrame = useEditorStore((s) => s.setCurrentFrame);
  const timelineZoom = useEditorStore((s) => s.timelineZoom);
  const setTimelineZoom = useEditorStore((s) => s.setTimelineZoom);

  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [snap, setSnap] = useState(true);
  const toast = useToast();

  const scenes = config?.scenes ?? [];
  const fps = config?.meta.fps ?? 30;
  const totalFrames = useMemo(() => {
    const last = scenes[scenes.length - 1];
    return last ? last.startFrame + last.durationFrames : fps * 5;
  }, [scenes, fps]);

  const selectedScene = scenes.find((s) => s.id === selectedSceneId) ?? null;
  const trackAreaHeight = TRACK_HEIGHT * 3;

  async function commitDuration(sceneId: string, durationFrames: number) {
    const snapped = snap ? Math.round(durationFrames / (fps / 10)) * (fps / 10) : durationFrames;
    try {
      const { config: next } = await api.updateScene(projectId, sceneId, { durationFrames: Math.max(3, Math.round(snapped)) });
      applyConfig(next);
    } catch (err) {
      toast.push({ variant: "error", title: "Couldn't resize scene", description: err instanceof Error ? err.message : undefined });
    }
  }

  async function commitReorder(targetIndex: number) {
    if (dragIndex === null || dragIndex === targetIndex) {
      setDragIndex(null);
      setDragOverIndex(null);
      return;
    }
    const ids = scenes.map((s) => s.id);
    const [moved] = ids.splice(dragIndex, 1);
    ids.splice(targetIndex, 0, moved);
    setDragIndex(null);
    setDragOverIndex(null);
    try {
      const { config: next } = await api.reorderScenes(projectId, ids);
      applyConfig(next);
    } catch (err) {
      toast.push({ variant: "error", title: "Couldn't reorder scenes", description: err instanceof Error ? err.message : undefined });
    }
  }

  async function splitAtPlayhead() {
    if (!selectedScene) {
      toast.push({ variant: "info", title: "Select a scene to split first" });
      return;
    }
    await splitSceneById(selectedScene.id);
  }

  async function rippleDeleteSelected() {
    if (!selectedScene) return;
    await deleteSceneById(selectedScene.id);
  }

  async function deleteSceneById(sceneId: string) {
    try {
      const { config: next } = await api.deleteScene(projectId, sceneId);
      applyConfig(next);
      if (sceneId === selectedSceneId) selectScene(null);
    } catch (err) {
      toast.push({ variant: "error", title: "Couldn't delete scene", description: err instanceof Error ? err.message : undefined });
    }
  }

  async function duplicateSceneById(sceneId: string) {
    try {
      const { config: next } = await api.duplicateScene(projectId, sceneId);
      applyConfig(next);
    } catch (err) {
      toast.push({ variant: "error", title: "Couldn't duplicate scene", description: err instanceof Error ? err.message : undefined });
    }
  }

  async function splitSceneById(sceneId: string) {
    const scene = scenes.find((s) => s.id === sceneId);
    if (!scene) return;
    // Read non-reactively — this only needs the current value at click time, and subscribing
    // here would defeat the point of isolating `currentFrame` to `PlayheadTrack` (see its
    // comment): every frame tick would re-render this whole component again.
    const currentFrame = useEditorStore.getState().currentFrame;
    if (currentFrame <= scene.startFrame || currentFrame >= scene.startFrame + scene.durationFrames) {
      toast.push({ variant: "info", title: "Move the playhead inside this scene to split" });
      return;
    }
    try {
      const { config: next } = await api.splitScene(projectId, sceneId, currentFrame);
      applyConfig(next);
    } catch (err) {
      toast.push({ variant: "error", title: "Couldn't split scene", description: err instanceof Error ? err.message : undefined });
    }
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-3 h-10 border-b border-border shrink-0">
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" onClick={splitAtPlayhead} title="Split at playhead (S)">
            <Scissors className="h-3.5 w-3.5" /> Split
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => selectedScene && duplicateSceneById(selectedScene.id)}
            disabled={!selectedScene}
            title="Duplicate (Ctrl+D)"
          >
            <Copy className="h-3.5 w-3.5" /> Duplicate
          </Button>
          <Button size="sm" variant="ghost" onClick={rippleDeleteSelected} disabled={!selectedScene} title="Ripple delete (Del)">
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </Button>
          <Button size="sm" variant={snap ? "secondary" : "ghost"} onClick={() => setSnap((v) => !v)} title="Snap to grid">
            <Magnet className="h-3.5 w-3.5" /> Snap
          </Button>
        </div>
        <div className="flex items-center gap-1">
          <Button size="icon" variant="ghost" onClick={() => setTimelineZoom(timelineZoom - 1)}>
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <span className="text-[11px] text-muted w-10 text-center tabular-nums">{timelineZoom}x</span>
          <Button size="icon" variant="ghost" onClick={() => setTimelineZoom(timelineZoom + 1)}>
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-auto relative">
        {scenes.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <EmptyState icon={Clapperboard} title="No scenes yet" description="Scenes appear here once the project has been analyzed and built." />
          </div>
        ) : (
          <div className="relative" style={{ width: totalFrames * timelineZoom + 28 }}>
            <div className="flex">
              <div className="w-28 shrink-0 sticky left-0 z-10 bg-background/95 backdrop-blur border-r border-b border-border" style={{ height: RULER_HEIGHT }} />
              <TimelineRuler totalFrames={totalFrames} fps={fps} pxPerFrame={timelineZoom} onSeek={setCurrentFrame} />
            </div>

            <TrackRow label="Scenes" width={totalFrames * timelineZoom}>
              {scenes.map((scene, i) => (
                <SceneClip
                  key={scene.id}
                  scene={scene}
                  index={i}
                  pxPerFrame={timelineZoom}
                  isSelected={scene.id === selectedSceneId}
                  isDragTarget={dragOverIndex === i}
                  onSelect={() => selectScene(scene.id)}
                  onResizeCommit={(d) => commitDuration(scene.id, d)}
                  onDragStart={setDragIndex}
                  onDragOverClip={setDragOverIndex}
                  onDrop={() => commitReorder(dragOverIndex ?? scenes.length - 1)}
                  onSplit={() => splitSceneById(scene.id)}
                  onDuplicate={() => duplicateSceneById(scene.id)}
                  onDelete={() => deleteSceneById(scene.id)}
                />
              ))}
            </TrackRow>

            <TrackRow label="Layers" width={totalFrames * timelineZoom}>
              {selectedScene?.layers.map((layer, i) => (
                <div
                  key={layer.id}
                  className="absolute top-1 rounded-md bg-surfaceStrong border border-border px-2 flex items-center text-[10px] text-muted"
                  style={{
                    left: selectedScene.startFrame * timelineZoom,
                    width: selectedScene.durationFrames * timelineZoom,
                    height: 18,
                    top: 4 + i * 20,
                  }}
                  title={layer.type}
                >
                  {layer.type}
                </div>
              ))}
            </TrackRow>

            <TrackRow label="Audio" width={totalFrames * timelineZoom}>
              <div
                className="absolute top-2 h-8 rounded-md bg-primary/20 border border-primary/40"
                style={{ left: 0, width: totalFrames * timelineZoom }}
              />
              {config?.audio.sfxCues.map((cue, i) => (
                <div key={i} className="absolute top-2 w-0.5 h-8 bg-accent" style={{ left: cue.atFrame * timelineZoom }} title={cue.file} />
              ))}
            </TrackRow>

            <PlayheadTrack pxPerFrame={timelineZoom} trackAreaHeight={trackAreaHeight} />
          </div>
        )}
      </div>
    </div>
  );
}
