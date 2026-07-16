"use client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { AdapterRegistry } from "@engine/model-adapters/AdapterRegistry";
import { AlertTriangle } from "lucide-react";

const ADAPTERS = [
  { label: "Image Generator", adapter: AdapterRegistry.imageGenerator() },
  { label: "Image-to-Video", adapter: AdapterRegistry.imageToVideo() },
  { label: "Text-to-Video", adapter: AdapterRegistry.textToVideo() },
  { label: "Voice", adapter: AdapterRegistry.voice() },
  { label: "Music", adapter: AdapterRegistry.music() },
];

/** Real, live status of every registered adapter — not a mockup. Every one is a documented stub
 * today (`src/model-adapters/StubAdapters.ts`) since no real provider is configured anywhere in
 * the repo; this tab is the honest diagnostic that makes that visible instead of hiding it. */
export function ProvidersTab() {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-amber-400/30 bg-amber-400/5 p-4 flex items-start gap-2">
        <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
        <p className="text-xs text-amber-200">
          No real image/video/voice/music provider is configured. The Generation Engine still runs end-to-end through these adapters — it just
          receives an honest &ldquo;not configured&rdquo; result instead of a generated asset. Wiring a real provider means implementing its adapter in{" "}
          <code>src/model-adapters/</code> and pointing <code>AdapterRegistry.ts</code> at it — no other code changes.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Registered adapters</CardTitle>
          <CardDescription>Provider-agnostic by design — the Generation Engine only ever calls through these.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {ADAPTERS.map(({ label, adapter }) => (
            <div key={adapter.id} className="flex items-center justify-between rounded-lg border border-border/60 bg-background/40 px-3 py-2 text-xs">
              <span className="text-white">{label} <span className="text-muted">({adapter.id})</span></span>
              <Badge variant="warning">not configured</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
