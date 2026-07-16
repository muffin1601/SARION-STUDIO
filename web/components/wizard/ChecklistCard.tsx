"use client";
import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { Upload, Copy, Check, X, AlertTriangle, CheckCircle2, Circle } from "lucide-react";
import type { ChecklistItem, ChecklistItemStatus } from "@engine/asset-engine/AssetChecklist";

const CATEGORY_LABELS: Record<string, string> = {
  background_video: "Background Video",
  broll: "B-Roll",
  logo: "Logo",
  screenshot: "Screenshot",
  ui_element: "UI Element",
  icon: "Icon",
  chart: "Chart",
  animation: "Animation",
  sfx: "Sound Effect",
  music: "Music",
  image: "Image",
  overlay: "Overlay",
  mask: "Mask",
  transition: "Transition",
  lower_third: "Lower Third",
  cta: "Call To Action",
  branding: "Branding",
  motion_graphic: "Motion Graphic",
  character: "Character",
  stock_footage: "Stock Footage",
};

function formatTimestamp(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="text-muted hover:text-white shrink-0"
      title="Copy"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  );
}

export function ChecklistCard({ projectId, item, status }: { projectId: string; item: ChecklistItem; status: ChecklistItemStatus | undefined }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const resolvedStatus = status?.status ?? "missing";

  const skipMutation = useMutation({
    mutationFn: () => api.skipChecklistItem(projectId, item.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["asset-checklist", projectId] }),
  });
  const unskipMutation = useMutation({
    mutationFn: () => api.unskipChecklistItem(projectId, item.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["asset-checklist", projectId] }),
  });

  async function handleUpload(file: File) {
    setUploading(true);
    try {
      const res = await api.uploadChecklistAsset(projectId, file, item.id);
      queryClient.invalidateQueries({ queryKey: ["asset-checklist", projectId] });
      if (res.validation.errors.length > 0) {
        toast.push({ title: "Uploaded with errors", description: res.validation.errors.join(" "), variant: "error" });
      } else if (res.validation.warnings.length > 0) {
        toast.push({ title: "Uploaded — check warnings", description: res.validation.warnings.join(" "), variant: "info" });
      } else {
        toast.push({ title: `"${item.name}" uploaded`, variant: "success" });
      }
    } catch (err) {
      toast.push({ title: "Upload failed", description: err instanceof Error ? err.message : undefined, variant: "error" });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm text-white font-medium">{item.name}</p>
            <Badge variant="outline">{CATEGORY_LABELS[item.category] ?? item.category}</Badge>
            <Badge variant={item.required ? "warning" : "default"}>{item.required ? "Required" : "Optional"}</Badge>
          </div>
          <p className="text-[11px] text-muted mt-1">{item.purpose}</p>
        </div>
        <div className="shrink-0">
          {resolvedStatus === "uploaded" && (
            <span className="flex items-center gap-1 text-[11px] text-success">
              <CheckCircle2 className="h-3.5 w-3.5" /> Uploaded
            </span>
          )}
          {resolvedStatus === "skipped" && (
            <span className="flex items-center gap-1 text-[11px] text-muted">
              <X className="h-3.5 w-3.5" /> Skipped
            </span>
          )}
          {resolvedStatus === "missing" && (
            <span className="flex items-center gap-1 text-[11px] text-muted">
              <Circle className="h-3.5 w-3.5" /> Missing
            </span>
          )}
        </div>
      </div>

      <p className="text-xs text-white/80 mt-3">{item.description}</p>

      <div className="mt-3 rounded-lg border border-border/60 bg-background/40 p-3">
        <div className="flex items-start justify-between gap-2">
          <p className="text-[11px] text-muted italic leading-relaxed">{item.aiPrompt}</p>
          <CopyButton text={item.aiPrompt} />
        </div>
        <p className="text-[10px] text-muted/70 mt-1">Use as a stock search query or AI image/video generation prompt.</p>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {item.searchKeywords.map((kw) => (
          <span key={kw} className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-muted">
            {kw}
          </span>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1 text-[11px] text-muted">
        <span>Appears at {formatTimestamp(item.appearsAtSeconds)}</span>
        {item.durationSeconds !== undefined && <span>{item.durationSeconds}s</span>}
        <span className="capitalize">{item.orientation}</span>
        <span>{item.quality}</span>
        <span>{item.acceptedFormats.join(", ")}</span>
        {item.style.length > 0 && <span>{item.style.join(" · ")}</span>}
      </div>

      {status?.validation && (status.validation.errors.length > 0 || status.validation.warnings.length > 0) && (
        <div className="mt-3 space-y-1">
          {status.validation.errors.map((e, i) => (
            <p key={i} className="flex items-start gap-1.5 text-[11px] text-danger">
              <AlertTriangle className="h-3 w-3 mt-0.5 shrink-0" /> {e}
            </p>
          ))}
          {status.validation.warnings.map((w, i) => (
            <p key={i} className="flex items-start gap-1.5 text-[11px] text-amber-300">
              <AlertTriangle className="h-3 w-3 mt-0.5 shrink-0" /> {w}
            </p>
          ))}
        </div>
      )}

      <div className="mt-3 pt-3 border-t border-border/60 flex items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleUpload(file);
          }}
        />
        <Button size="sm" variant="secondary" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
          <Upload className="h-3.5 w-3.5" /> {uploading ? "Uploading…" : resolvedStatus === "uploaded" ? "Replace" : "Upload"}
        </Button>
        {!item.required && resolvedStatus !== "skipped" && (
          <Button size="sm" variant="ghost" onClick={() => skipMutation.mutate()} disabled={skipMutation.isPending}>
            Skip
          </Button>
        )}
        {resolvedStatus === "skipped" && (
          <Button size="sm" variant="ghost" onClick={() => unskipMutation.mutate()} disabled={unskipMutation.isPending}>
            Unskip
          </Button>
        )}
      </div>
    </div>
  );
}
