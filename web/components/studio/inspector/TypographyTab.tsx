"use client";
import captionStylesJson from "@engine/presets/captionStyles.json";
import type { CaptionStyle, ProjectConfig } from "@engine/types";
import { api } from "@/lib/api";
import { useEditorStore } from "@/lib/stores/editorStore";
import { useToast } from "@/components/ui/Toast";
import { LabeledSelect, LabeledNumber, LabeledColor, LabeledToggle } from "./Field";

const CAPTION_STYLES = captionStylesJson as CaptionStyle[];

export function TypographyTab({ projectId, config }: { projectId: string; config: ProjectConfig }) {
  const applyConfig = useEditorStore((s) => s.applyConfig);
  const toast = useToast();

  const base = CAPTION_STYLES.find((c) => c.id === config.meta.captionStyleId) ?? CAPTION_STYLES[0];
  const style: CaptionStyle = { ...base, ...config.meta.captionStyleOverride };

  async function patch(p: Partial<CaptionStyle>) {
    try {
      const { config: next } = await api.updateCaptionStyle(projectId, p);
      applyConfig(next);
    } catch (err) {
      toast.push({ variant: "error", title: "Couldn't update typography", description: err instanceof Error ? err.message : undefined });
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <LabeledSelect label="Font" value={style.fontFamily} options={["heading", "body"]} onChange={(v) => patch({ fontFamily: v as CaptionStyle["fontFamily"] })} />
      <LabeledNumber label="Weight" value={style.fontWeight} min={100} max={900} step={100} onCommit={(v) => patch({ fontWeight: v })} />
      <LabeledNumber label="Size" value={style.fontSize} min={12} max={200} onCommit={(v) => patch({ fontSize: v })} />
      <LabeledNumber label="Line Height" value={style.lineHeight ?? 1.1} min={0.8} max={2} step={0.05} onCommit={(v) => patch({ lineHeight: v })} />
      <LabeledNumber label="Tracking (letter spacing, px)" value={style.letterSpacing ?? 0} min={-5} max={20} step={0.5} onCommit={(v) => patch({ letterSpacing: v })} />
      <LabeledSelect label="Alignment" value={style.align ?? "center"} options={["left", "center", "right"]} onChange={(v) => patch({ align: v as CaptionStyle["align"] })} />
      <LabeledColor label="Normal Color" value={style.normalColor} onCommit={(v) => patch({ normalColor: v })} />
      <LabeledColor label="Emphasis Color" value={style.emphasisColor} onCommit={(v) => patch({ emphasisColor: v })} />

      <div className="border-t border-border pt-3">
        <p className="text-[11px] text-muted uppercase tracking-wide mb-2">Gradient</p>
        <div className="grid grid-cols-2 gap-2">
          <LabeledColor label="From" value={style.gradient?.from ?? "#3EA6FF"} onCommit={(from) => patch({ gradient: { from, to: style.gradient?.to ?? "#00E5FF" } })} />
          <LabeledColor label="To" value={style.gradient?.to ?? "#00E5FF"} onCommit={(to) => patch({ gradient: { from: style.gradient?.from ?? "#3EA6FF", to } })} />
        </div>
      </div>

      <div className="border-t border-border pt-3 flex flex-col gap-3">
        <p className="text-[11px] text-muted uppercase tracking-wide">Stroke</p>
        <LabeledColor label="Stroke Color" value={style.strokeColor ?? "#000000"} onCommit={(v) => patch({ strokeColor: v })} />
        <LabeledNumber label="Stroke Width" value={style.strokeWidth ?? 1} min={0} max={10} step={0.5} onCommit={(v) => patch({ strokeWidth: v })} />
      </div>

      <div className="border-t border-border pt-3 flex flex-col gap-3">
        <p className="text-[11px] text-muted uppercase tracking-wide">Shadow</p>
        <LabeledColor label="Color" value={style.shadow?.color ?? "rgba(0,0,0,0.6)"} onCommit={(color) => patch({ shadow: { color, blur: style.shadow?.blur ?? 8, offsetX: style.shadow?.offsetX ?? 0, offsetY: style.shadow?.offsetY ?? 2 } })} />
        <LabeledNumber label="Blur" value={style.shadow?.blur ?? 8} min={0} max={40} onCommit={(blur) => patch({ shadow: { color: style.shadow?.color ?? "rgba(0,0,0,0.6)", blur, offsetX: style.shadow?.offsetX ?? 0, offsetY: style.shadow?.offsetY ?? 2 } })} />
      </div>

      <LabeledToggle label="Auto Wrap" value={style.autoWrap !== false} onChange={(v) => patch({ autoWrap: v })} />

      <p className="text-[11px] text-muted/70 leading-relaxed">
        Responsive scaling and Safe Area are handled structurally (frame-size-derived layout and
        `SafeAreaEngine`), not as a per-style toggle — the Depth/Properties tabs are where safe-area
        opt-out lives per layer.
      </p>
    </div>
  );
}
