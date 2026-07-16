"use client";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { toImagePromptString, toVideoPromptString, negativePromptString } from "@engine/prompt-engine/PromptTranslator";
import type { ProductionBlueprint } from "@engine/director-ai/types";
import { Copy, Check } from "lucide-react";

function CopyRow({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-lg border border-border/60 bg-background/40 p-3">
      <div className="flex items-center justify-between">
        <p className="text-[11px] text-muted uppercase tracking-wide">{label}</p>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="text-muted hover:text-white"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
        </button>
      </div>
      <p className="text-[11px] text-white/80 mt-1">{text}</p>
    </div>
  );
}

export function PromptPreviewTab({ blueprint }: { blueprint: ProductionBlueprint | null }) {
  if (!blueprint) return <p className="text-sm text-muted">No production blueprint yet.</p>;
  const allShots = Object.values(blueprint.shotsByBeat).flat();

  return (
    <div className="space-y-4">
      {allShots.map((shot) => (
        <Card key={shot.id}>
          <CardHeader>
            <CardTitle>{shot.id}</CardTitle>
            <CardDescription>{shot.shotType.replace(/_/g, " ")} · {shot.lensMm}mm · {shot.durationSeconds}s</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <CopyRow label="Image prompt" text={toImagePromptString(shot.prompt)} />
            <CopyRow label="Video prompt" text={toVideoPromptString(shot.prompt)} />
            <CopyRow label="Negative prompt" text={negativePromptString(shot.prompt)} />
          </CardContent>
        </Card>
      ))}
      {allShots.length === 0 && <p className="text-sm text-muted">No shots yet.</p>}
    </div>
  );
}
