"use client";
import type { ProjectConfig, Scene } from "@engine/types";

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between text-xs py-1.5 border-b border-white/5 last:border-0">
      <span className="text-muted">{label}</span>
      <span className="text-white/80 font-mono">{value}</span>
    </div>
  );
}

export function MetadataTab({ config, scene }: { config: ProjectConfig; scene: Scene }) {
  const fps = config.meta.fps;
  return (
    <div className="rounded-xl border border-border bg-surface p-3">
      <Row label="Scene ID" value={scene.id} />
      <Row label="Role" value={scene.role} />
      <Row label="Start Frame" value={scene.startFrame} />
      <Row label="Duration (frames)" value={scene.durationFrames} />
      <Row label="Frame Range" value={`${scene.startFrame} – ${scene.startFrame + scene.durationFrames}`} />
      <Row label="Time Range" value={`${(scene.startFrame / fps).toFixed(2)}s – ${((scene.startFrame + scene.durationFrames) / fps).toFixed(2)}s`} />
      <Row label="VO Range" value={`${scene.voStart.toFixed(2)}s – ${scene.voEnd.toFixed(2)}s`} />
      <Row label="Transition Preset" value={scene.transitionInPresetId} />
      <Row label="Layer Count" value={scene.layers.length} />
      <Row label="Motion Directive" value={scene.motionDirective ? "configured" : "none (legacy camera)"} />
      <Row label="Locked" value={scene.locked ? "yes" : "no"} />
      <Row label="Visible" value={scene.visible === false ? "no" : "yes"} />
    </div>
  );
}
