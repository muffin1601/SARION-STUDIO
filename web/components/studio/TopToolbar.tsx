"use client";
import Link from "next/link";
import { ArrowLeft, Undo2, Redo2, Save, Play, Pause, Download, Loader2, Wand2, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useEditorStore } from "@/lib/stores/editorStore";
import { api } from "@/lib/api";
import styles from "./TopToolbar.module.css";

interface Props {
  projectId: string;
  projectName: string;
  qualityScore?: number;
  directorStatus?: "not-run" | "passed" | "needs-revision";
  saveState: "idle" | "saving" | "saved" | "error";
  onExport: () => void;
  exporting: boolean;
  /** Must persist the restored config (not just update local state) — matches the Ctrl+Z
   * keyboard shortcut's behavior, which already did this correctly. */
  onUndo: () => void;
  onRedo: () => void;
}

const DIRECTOR_LABEL: Record<NonNullable<Props["directorStatus"]>, string> = {
  "not-run": "Director: not run",
  passed: "Director: passed",
  "needs-revision": "Director: needs revision",
};

export function TopToolbar({ projectId, projectName, qualityScore, directorStatus, saveState, onExport, exporting, onUndo, onRedo }: Props) {
  const past = useEditorStore((s) => s.past);
  const future = useEditorStore((s) => s.future);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const setIsPlaying = useEditorStore((s) => s.setIsPlaying);
  const advancedMode = useEditorStore((s) => s.advancedMode);
  const toggleAdvancedMode = useEditorStore((s) => s.toggleAdvancedMode);

  return (
    <div className={styles.root}>
      <div className={styles.left}>
        <Button asChild size="icon" variant="ghost">
          <Link href={`/projects/${projectId}`}>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <span className={styles.projectName}>{projectName}</span>

        <div className={styles.divider} />

        <Button
          size="icon"
          variant="ghost"
          disabled={past.length === 0}
          onClick={() => {
            api.track(projectId, { type: "client", action: "undo_clicked" });
            onUndo();
          }}
          title="Undo (Ctrl+Z)"
        >
          <Undo2 className="h-4 w-4" />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          disabled={future.length === 0}
          onClick={() => {
            api.track(projectId, { type: "client", action: "redo_clicked" });
            onRedo();
          }}
          title="Redo (Ctrl+Shift+Z)"
        >
          <Redo2 className="h-4 w-4" />
        </Button>

        <div className={styles.divider} />

        <Button size="icon" variant="ghost" onClick={() => setIsPlaying(!isPlaying)} title="Play/Pause (Space)">
          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </Button>

        <span className={styles.saveState}>
          <Save className="h-3.5 w-3.5" />
          {saveState === "saving" && "Saving…"}
          {saveState === "saved" && "Saved"}
          {saveState === "error" && <span style={{ color: "var(--accent-danger)" }}>Save failed</span>}
          {saveState === "idle" && "All changes saved"}
        </span>
      </div>

      <div className={styles.right}>
        <Button
          size="sm"
          variant={advancedMode ? "secondary" : "ghost"}
          onClick={() => {
            api.track(projectId, { type: "client", action: "advanced_mode_toggled", enabled: !advancedMode });
            toggleAdvancedMode();
          }}
          title="Toggle between the AI Director view and full manual controls"
        >
          {advancedMode ? <SlidersHorizontal className="h-3.5 w-3.5" /> : <Wand2 className="h-3.5 w-3.5" />}
          {advancedMode ? "Advanced Mode" : "Director Mode"}
        </Button>
        {qualityScore !== undefined && <Badge variant={qualityScore >= 90 ? "success" : "warning"}>Quality {qualityScore}/100</Badge>}
        {directorStatus && (
          <Badge variant={directorStatus === "passed" ? "success" : directorStatus === "needs-revision" ? "warning" : "outline"}>
            {DIRECTOR_LABEL[directorStatus]}
          </Badge>
        )}
        <Button size="sm" variant="secondary" onClick={onExport} disabled={exporting}>
          {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
          Export
        </Button>
      </div>
    </div>
  );
}
