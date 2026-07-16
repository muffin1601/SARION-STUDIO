"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Panel, PanelGroup } from "react-resizable-panels";
import { api } from "@/lib/api";
import { useToast } from "@/components/ui/Toast";
import { useEditorStore } from "@/lib/stores/editorStore";
import { TopToolbar } from "@/components/studio/TopToolbar";
import { ContextPanel } from "@/components/shell/ContextPanel/ContextPanel";
import { ResizeHandle } from "@/components/shell/ResizeHandle";
import { OnboardingStepper } from "@/components/shell/OnboardingStepper";
import { RightInspector } from "@/components/studio/RightInspector";
import { BottomTimeline } from "@/components/studio/BottomTimeline";
import { SceneBlocks } from "@/components/studio/SceneBlocks";
import { CenterPreview } from "@/components/studio/CenterPreview";
import { CommandPalette } from "@/components/studio/CommandPalette";
import { Skeleton } from "@/components/ui/Skeleton";
import { ExportPanel } from "@/components/export/ExportPanel";
import { X } from "lucide-react";

export default function StudioPage() {
  const params = useParams<{ id: string }>();
  const projectId = params.id;
  const toast = useToast();

  const config = useEditorStore((s) => s.config);
  const hydrate = useEditorStore((s) => s.hydrate);
  const applyConfig = useEditorStore((s) => s.applyConfig);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const selectedSceneId = useEditorStore((s) => s.selectedSceneId);
  const selectScene = useEditorStore((s) => s.selectScene);
  const setIsPlaying = useEditorStore((s) => s.setIsPlaying);
  const toggleCommandPalette = useEditorStore((s) => s.toggleCommandPalette);
  const commandPaletteOpen = useEditorStore((s) => s.commandPaletteOpen);
  const advancedMode = useEditorStore((s) => s.advancedMode);

  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [exportPanelOpen, setExportPanelOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const projectQuery = useQuery({ queryKey: ["project", projectId], queryFn: () => api.getProject(projectId) });
  const previewQuery = useQuery({
    queryKey: ["preview", projectId],
    queryFn: () => api.getPreview(projectId),
    retry: false,
  });

  useEffect(() => {
    if (previewQuery.data?.config) hydrate(projectId, previewQuery.data.config);
  }, [previewQuery.data, projectId, hydrate]);

  async function persistUndoRedo(next: ReturnType<typeof undo>, source: "undo" | "redo") {
    if (!next) return;
    setSaveState("saving");
    try {
      await api.saveConfig(projectId, next, source);
      setSaveState("saved");
    } catch {
      setSaveState("error");
    }
  }

  // Global keyboard shortcuts.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      const isEditable = target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        toggleCommandPalette(true);
        return;
      }
      if (isEditable) return;

      if (e.code === "Space") {
        e.preventDefault();
        setIsPlaying(!useEditorStore.getState().isPlaying);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && e.shiftKey) {
        e.preventDefault();
        persistUndoRedo(redo(), "redo");
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        persistUndoRedo(undo(), "undo");
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedSceneId) {
          e.preventDefault();
          api
            .deleteScene(projectId, selectedSceneId)
            .then(({ config: next }) => {
              applyConfig(next);
              selectScene(null);
            })
            .catch((err) => toast.push({ variant: "error", title: "Couldn't delete scene", description: err.message }));
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        if (selectedSceneId) {
          e.preventDefault();
          api
            .duplicateScene(projectId, selectedSceneId)
            .then(({ config: next }) => applyConfig(next))
            .catch((err) => toast.push({ variant: "error", title: "Couldn't duplicate scene", description: err.message }));
        }
      } else if (e.key.toLowerCase() === "s") {
        const scene = useEditorStore.getState().config?.scenes.find((sc) => sc.id === selectedSceneId);
        if (!scene) {
          toast.push({ variant: "info", title: "Select a scene to split first" });
          return;
        }
        const frame = useEditorStore.getState().currentFrame;
        if (frame <= scene.startFrame || frame >= scene.startFrame + scene.durationFrames) {
          toast.push({ variant: "info", title: "Move the playhead inside the selected scene to split" });
          return;
        }
        e.preventDefault();
        api
          .splitScene(projectId, scene.id, frame)
          .then(({ config: next }) => applyConfig(next))
          .catch((err) => toast.push({ variant: "error", title: "Couldn't split scene", description: err.message }));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSceneId, projectId]);

  if (projectQuery.isLoading || previewQuery.isLoading) {
    return (
      <div className="h-screen flex flex-col overflow-hidden">
        <div className="h-14 shrink-0 border-b border-border flex items-center px-4 gap-3">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-16 ml-auto" />
          <Skeleton className="h-8 w-20" />
        </div>
        <div className="flex-1 flex min-h-0">
          <Skeleton className="w-[20%] h-full rounded-none" />
          <div className="flex-1 flex flex-col min-w-0 border-x border-border">
            <Skeleton className="flex-[72] rounded-none" />
            <div className="h-px bg-border" />
            <Skeleton className="flex-[28] rounded-none" />
          </div>
          <Skeleton className="w-[24%] h-full rounded-none" />
        </div>
      </div>
    );
  }

  if (previewQuery.isError || !config) {
    const p = projectQuery.data;
    return (
      <div className="h-screen flex flex-col overflow-hidden">
        <OnboardingStepper
          projectId={projectId}
          hasScript={!!p?.hasScript || !!p?.script}
          hasVoice={!!p?.hasTranscript}
          hasStory={!!p?.hasStory}
          hasDirection={!!p?.hasDirection}
          hasConfig={!!p?.hasConfig}
        />
      </div>
    );
  }

  const direction = projectQuery.data?.directionSummary;

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      <TopToolbar
        projectId={projectId}
        projectName={projectQuery.data?.project?.projectName ?? projectId}
        qualityScore={direction?.scores?.overall}
        directorStatus={direction ? (direction.qualityGate?.passed ? "passed" : "needs-revision") : "not-run"}
        saveState={saveState}
        onExport={() => setExportPanelOpen((v) => !v)}
        exporting={exporting}
        onUndo={() => persistUndoRedo(undo(), "undo")}
        onRedo={() => persistUndoRedo(redo(), "redo")}
      />

      {exportPanelOpen && (
        <div className="fixed top-16 right-4 z-50 w-[420px] rounded-xl border border-border bg-surfaceStrong/98 backdrop-blur p-4 shadow-2xl">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-display font-semibold text-white">Export</p>
            <button onClick={() => setExportPanelOpen(false)} className="text-muted hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
          <ExportPanel projectId={projectId} onJobStateChange={setExporting} />
        </div>
      )}

      <PanelGroup direction="horizontal" className="flex-1 min-h-0">
        <Panel defaultSize={20} minSize={14} maxSize={34}>
          <ContextPanel projectId={projectId} config={config} direction={direction ?? null} />
        </Panel>
        <ResizeHandle />
        <Panel defaultSize={56} minSize={30}>
          <PanelGroup direction="vertical">
            <Panel defaultSize={72} minSize={30}>
              <CenterPreview config={config} transcriptWords={previewQuery.data?.transcriptWords ?? []} />
            </Panel>
            <ResizeHandle />
            <Panel defaultSize={28} minSize={15} maxSize={55}>
              {advancedMode ? <BottomTimeline projectId={projectId} /> : <SceneBlocks projectId={projectId} config={config} />}
            </Panel>
          </PanelGroup>
        </Panel>
        <ResizeHandle />
        <Panel defaultSize={24} minSize={16} maxSize={38}>
          <RightInspector projectId={projectId} config={config} direction={direction ?? null} />
        </Panel>
      </PanelGroup>

      <CommandPalette projectId={projectId} config={config} />
    </div>
  );
}
