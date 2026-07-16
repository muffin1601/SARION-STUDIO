"use client";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import type { ProjectConfig, Scene } from "@engine/types";
import { api } from "@/lib/api";
import { useEditorStore } from "@/lib/stores/editorStore";
import { useToast } from "@/components/ui/Toast";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Search, Pin, AlertTriangle } from "lucide-react";
import { LayerPicker } from "./LayerPicker";
import { useSelectedLayer } from "./useSelectedLayer";

function MissingAssetsSummary({ projectId }: { projectId: string }) {
  const checklistQuery = useQuery({ queryKey: ["asset-checklist", projectId], queryFn: () => api.getAssetChecklist(projectId) });
  const missingRequired = checklistQuery.data?.missingRequired ?? [];
  if (missingRequired.length === 0) return null;

  return (
    <div className="rounded-xl border border-danger/30 bg-danger/5 p-3">
      <p className="text-[11px] font-medium text-danger flex items-center gap-1.5">
        <AlertTriangle className="h-3.5 w-3.5" /> {missingRequired.length} required asset{missingRequired.length === 1 ? "" : "s"} missing — export is blocked
      </p>
      <ul className="mt-1.5 space-y-0.5">
        {missingRequired.slice(0, 5).map((item) => (
          <li key={item.id} className="text-[10px] text-muted">
            Scene {item.sceneIndex} · {item.name}
          </li>
        ))}
        {missingRequired.length > 5 && <li className="text-[10px] text-muted">+{missingRequired.length - 5} more</li>}
      </ul>
      <Link href={`/projects/${projectId}`} className="mt-1.5 inline-block text-[10px] text-primary hover:underline">
        Resolve in project Assets →
      </Link>
    </div>
  );
}

interface SearchResult {
  id: string;
  name: string;
  category: string;
  score: number;
  variants: Array<{ style: string; format: string; file: string; transparent?: boolean; publicPath: string }>;
}

export function AssetsTab({ projectId, scene }: { projectId: string; scene: Scene }) {
  const applyConfig = useEditorStore((s) => s.applyConfig);
  const toast = useToast();
  const { layer, layers, selectLayerId } = useSelectedLayer(scene);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  async function runSearch() {
    if (!query.trim()) return;
    setSearching(true);
    api.track(projectId, { type: "client", action: "asset_searched", query });
    try {
      const res = await api.getAssets(projectId, query);
      setResults(res.results ?? []);
    } catch (err) {
      toast.push({ variant: "error", title: "Search failed", description: err instanceof Error ? err.message : undefined });
    } finally {
      setSearching(false);
    }
  }

  async function replaceWith(result: SearchResult, variantIndex: number) {
    if (!layer) return;
    const variant = result.variants[variantIndex];
    if (!variant?.publicPath) {
      toast.push({ variant: "error", title: "That asset has no usable file to select" });
      return;
    }
    try {
      // Priority 1 (user selected) — persisted as a durable override so a later rebuild can
      // never silently discard this choice back to whatever the AI originally suggested.
      const { config } = await api.setAssetOverride(projectId, {
        sceneId: scene.id,
        layerId: layer.id,
        name: result.name,
        publicPath: variant.publicPath,
        colors: [],
        priority: "user",
      });
      applyConfig(config);
      api.track(projectId, { type: "client", action: "asset_replaced", assetName: result.name });
      toast.push({ variant: "success", title: `Replaced with "${result.name}"` });
    } catch (err) {
      toast.push({ variant: "error", title: "Couldn't replace asset", description: err instanceof Error ? err.message : undefined });
    }
  }

  async function pinCurrent() {
    if (!layer || !currentRef?.name || !currentRef.publicPath) return;
    try {
      // Priority 2 (pinned) — protects the AI's current pick from being replaced by a
      // *different* AI suggestion on the next re-analysis, without claiming it as an
      // explicit user selection the way Replace does.
      const { config } = await api.setAssetOverride(projectId, {
        sceneId: scene.id,
        layerId: layer.id,
        name: currentRef.name,
        publicPath: currentRef.publicPath,
        colors: [],
        priority: "pinned",
      });
      applyConfig(config);
      toast.push({ variant: "success", title: `Pinned "${currentRef.name}"` });
    } catch (err) {
      toast.push({ variant: "error", title: "Couldn't pin asset", description: err instanceof Error ? err.message : undefined });
    }
  }

  const currentRef = layer?.props?.assetRef as { name?: string; publicPath?: string | null } | undefined;

  return (
    <div className="flex flex-col gap-4">
      <MissingAssetsSummary projectId={projectId} />
      <LayerPicker layers={layers} layerId={layer?.id ?? ""} onChange={selectLayerId} />

      {layer && (
        <>
          <div>
            <label className="text-[11px] text-muted uppercase tracking-wide">Current Asset</label>
            <div className="mt-1 rounded-xl border border-border bg-surface p-3 text-xs text-muted flex items-center gap-3">
              {currentRef?.name ? (
                <>
                  {currentRef.publicPath && (
                    <div className="h-12 w-12 shrink-0 rounded-lg bg-surfaceStrong flex items-center justify-center overflow-hidden">
                      <Image src={`/${currentRef.publicPath}`} alt={currentRef.name} width={44} height={44} className="object-contain" unoptimized />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-white/80">{currentRef.name}</p>
                    {currentRef.publicPath && <p className="mt-0.5 truncate">{currentRef.publicPath}</p>}
                  </div>
                  {currentRef.publicPath && (
                    <Button size="sm" variant="ghost" onClick={pinCurrent} title="Protect this asset from changing on the next re-analysis">
                      <Pin className="h-3.5 w-3.5" /> Pin
                    </Button>
                  )}
                </>
              ) : (
                <p>No asset resolved for this layer yet.</p>
              )}
            </div>
          </div>

          <div>
            <label className="text-[11px] text-muted uppercase tracking-wide">Search (real AssetEngine.searchAssets)</label>
            <div className="mt-1 flex gap-2">
              <Input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && runSearch()} placeholder="e.g. chatgpt logo" />
              <Button size="icon" onClick={runSearch} disabled={searching}>
                <Search className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            {results.map((r) => (
              <div key={r.id} className="rounded-xl border border-border bg-surface p-3 flex items-center gap-3">
                <div className="h-10 w-10 shrink-0 rounded-lg bg-surfaceStrong flex items-center justify-center overflow-hidden">
                  {r.variants[0]?.publicPath && (
                    <Image src={`/${r.variants[0].publicPath}`} alt={r.name} width={36} height={36} className="object-contain" unoptimized />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-white/80 truncate">{r.name}</p>
                  <p className="text-[10px] text-muted">
                    {r.category} · score {r.score.toFixed(2)} · {r.variants.length} variant{r.variants.length === 1 ? "" : "s"}
                  </p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => replaceWith(r, 0)}>
                  Replace
                </Button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
