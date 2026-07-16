"use client";
import { Button } from "@/components/ui/Button";
import { Sparkles } from "lucide-react";

export function EnableMotionPrompt({ tabName, onEnable }: { tabName: string; onEnable: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-8 px-2 gap-3">
      <p className="text-xs text-muted">
        This scene doesn't have a Motion Engine directive yet, so {tabName} has nothing to drive the preview with.
      </p>
      <Button size="sm" onClick={onEnable}>
        <Sparkles className="h-3.5 w-3.5" /> Enable Motion Engine for this scene
      </Button>
    </div>
  );
}
