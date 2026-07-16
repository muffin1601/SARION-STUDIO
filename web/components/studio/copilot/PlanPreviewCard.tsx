"use client";
import type { CopilotAction } from "@engine/copilot/types";

function describeAction(action: CopilotAction): { title: string; detail: string } {
  switch (action.type) {
    case "updateScene":
      return { title: `Update scene "${action.sceneId}"`, detail: JSON.stringify(action.patch, null, 2) };
    case "updateLayer":
      return { title: `Update layer "${action.layerId}" in scene "${action.sceneId}"`, detail: JSON.stringify(action.patch, null, 2) };
    case "reorderScenes":
      return { title: "Reorder scenes", detail: action.orderedSceneIds.join(" → ") };
    case "splitScene":
      return { title: `Split scene "${action.sceneId}"`, detail: `at frame ${action.atFrame}` };
    case "deleteScene":
      return { title: `Delete scene "${action.sceneId}"`, detail: "This scene will be removed." };
    case "updateCaptionStyleOverride":
      return { title: "Update typography (project-wide)", detail: JSON.stringify(action.patch, null, 2) };
    case "updateAudioSettings":
      return { title: "Update audio settings", detail: JSON.stringify(action.patch, null, 2) };
    case "duplicateScene":
      return { title: `Duplicate scene "${action.sceneId}"`, detail: "A new scene is inserted right after it." };
  }
}

export function PlanPreviewCard({
  action,
  checked,
  onToggle,
}: {
  action: CopilotAction;
  checked: boolean;
  onToggle: (checked: boolean) => void;
}) {
  const { title, detail } = describeAction(action);
  return (
    <label className="flex items-start gap-2 rounded-lg border border-border bg-surface p-2 text-[11px] cursor-pointer">
      <input type="checkbox" checked={checked} onChange={(e) => onToggle(e.target.checked)} className="mt-0.5 accent-primary" />
      <div className="min-w-0">
        <p className="text-white/80 font-medium">{title}</p>
        <pre className="mt-1 whitespace-pre-wrap break-words text-[10px] text-muted font-mono">{detail}</pre>
      </div>
    </label>
  );
}
