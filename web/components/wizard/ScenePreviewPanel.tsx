"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";
import { Camera, Layers, ChevronDown, ChevronUp } from "lucide-react";

/** Read-only data preview of what the Composition Engine will build for one scene — layer
 * stack order, timing, animations, camera — before a full build/render exists. Not a
 * pixel-accurate canvas; the real Remotion player already covers that once a build runs. */
export function ScenePreviewPanel({ projectId, beatId, sceneLabel }: { projectId: string; beatId: string; sceneLabel: string }) {
  const [open, setOpen] = useState(false);
  const previewQuery = useQuery({
    queryKey: ["composition-preview", projectId, beatId],
    queryFn: () => api.getCompositionPreview(projectId, beatId),
    enabled: open,
  });

  const preview = previewQuery.data?.preview;
  const motion = preview?.motionDirective as { camera?: { type?: string; speed?: string }; motion?: { intensity?: string } } | undefined;

  return (
    <Card className="mt-3">
      <button type="button" onClick={() => setOpen((v) => !v)} className="w-full text-left">
        <CardHeader className="flex-row items-center justify-between py-3">
          <div className="flex items-center gap-2">
            <Layers className="h-3.5 w-3.5 text-primary" />
            <CardTitle className="text-sm">Composition preview — {sceneLabel}</CardTitle>
          </div>
          {open ? <ChevronUp className="h-4 w-4 text-muted" /> : <ChevronDown className="h-4 w-4 text-muted" />}
        </CardHeader>
      </button>
      {open && (
        <CardContent className="space-y-3 pt-0">
          {previewQuery.isLoading && <p className="text-xs text-muted">Composing…</p>}
          {previewQuery.isError && <p className="text-xs text-danger">Couldn&apos;t compose a preview yet — generate the asset checklist first.</p>}
          {preview && (
            <>
              <CardDescription>
                {preview.durationFrames} frames · transition &ldquo;{preview.transitionInPresetId}&rdquo;
              </CardDescription>
              {motion?.camera && (
                <div className="flex items-center gap-2 text-xs text-white">
                  <Camera className="h-3.5 w-3.5 text-primary" />
                  <span className="capitalize">{motion.camera.type}</span> · {motion.camera.speed} speed · {motion.motion?.intensity} intensity
                </div>
              )}
              <div className="space-y-1.5">
                <p className="text-[11px] text-muted uppercase tracking-wide">Layer stack (bottom → top)</p>
                {preview.layers.length === 0 ? (
                  <p className="text-xs text-muted">No checklist assets resolved for this scene yet.</p>
                ) : (
                  preview.layers.map((layer, i) => (
                    <div key={layer.id} className="flex items-center justify-between rounded-lg border border-border/60 bg-background/40 px-3 py-1.5 text-[11px]">
                      <span className="text-white">
                        {i + 1}. {layer.id.replace(/^asset-/, "")} <Badge variant="outline">{layer.type}</Badge>
                      </span>
                      <span className="text-muted">
                        {layer.startFrame}→{layer.durationFrames === "full-scene" ? "end" : layer.startFrame + Number(layer.durationFrames)}
                        {layer.animationEnter ? ` · in:${layer.animationEnter}` : ""}
                        {layer.animationExit ? ` · out:${layer.animationExit}` : ""}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </CardContent>
      )}
    </Card>
  );
}
