"use client";
import { useState } from "react";
import type { ProjectConfig } from "@engine/types";
import { api } from "@/lib/api";
import { useEditorStore } from "@/lib/stores/editorStore";
import { useToast } from "@/components/ui/Toast";
import { LabeledNumber, LabeledSlider, LabeledToggle } from "./Field";

export function AudioTab({ projectId, config }: { projectId: string; config: ProjectConfig }) {
  const applyConfig = useEditorStore((s) => s.applyConfig);
  const toast = useToast();
  const [cueIndex, setCueIndex] = useState(0);
  const cues = config.audio.sfxCues;
  const cue = cues[cueIndex];

  async function patch(p: Parameters<typeof api.updateAudio>[1]) {
    try {
      const { config: next } = await api.updateAudio(projectId, p);
      applyConfig(next);
    } catch (err) {
      toast.push({ variant: "error", title: "Couldn't update audio", description: err instanceof Error ? err.message : undefined });
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <label className="text-[11px] text-muted uppercase tracking-wide">Music</label>
        <p className="mt-1 text-xs text-white/70">{config.audio.musicFile ?? "No music track set for this project."}</p>
      </div>

      <div className="border-t border-border pt-3 flex flex-col gap-3">
        <LabeledToggle
          label="Duck Music"
          value={config.audio.musicDucking?.enabled ?? false}
          onChange={(enabled) => patch({ musicDucking: { enabled, duckVolume: config.audio.musicDucking?.duckVolume ?? 0.04 } })}
        />
        {config.audio.musicDucking?.enabled && (
          <LabeledSlider
            label="Duck Volume"
            value={config.audio.musicDucking.duckVolume}
            min={0}
            max={0.12}
            onCommit={(duckVolume) => patch({ musicDucking: { enabled: true, duckVolume } })}
          />
        )}
      </div>

      <div className="border-t border-border pt-3 flex flex-col gap-3">
        <p className="text-[11px] text-muted uppercase tracking-wide">SFX Cues ({cues.length})</p>
        {cues.length === 0 ? (
          <p className="text-xs text-muted">No SFX cues in this project.</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-1">
              {cues.map((c, i) => (
                <button
                  key={i}
                  onClick={() => setCueIndex(i)}
                  className={`text-[10px] px-2 py-1 rounded-md border ${
                    i === cueIndex ? "border-primary text-primary bg-primary/10" : "border-border text-muted hover:text-white"
                  }`}
                >
                  #{i} · {c.file}
                </button>
              ))}
            </div>

            {cue && (
              <>
                <p className="text-xs text-muted">
                  at frame {cue.atFrame} · file {cue.file}
                </p>
                <LabeledSlider
                  label="Volume"
                  value={cue.volume}
                  min={0}
                  max={1}
                  onCommit={(volume) => patch({ sfxCuePatch: { index: cueIndex, volume } })}
                />
                <div className="grid grid-cols-2 gap-2">
                  <LabeledNumber label="Fade In (frames)" value={cue.fadeInFrames ?? 0} min={0} onCommit={(fadeInFrames) => patch({ sfxCuePatch: { index: cueIndex, fadeInFrames: Math.round(fadeInFrames) } })} />
                  <LabeledNumber label="Fade Out (frames)" value={cue.fadeOutFrames ?? 0} min={0} onCommit={(fadeOutFrames) => patch({ sfxCuePatch: { index: cueIndex, fadeOutFrames: Math.round(fadeOutFrames) } })} />
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
