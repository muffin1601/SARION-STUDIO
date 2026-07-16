"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Input, Label } from "@/components/ui/Input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useWizardStore } from "@/lib/stores/wizardStore";
import { api } from "@/lib/api";
import { useToast } from "@/components/ui/Toast";
import { ChecklistCard } from "./ChecklistCard";
import { ScenePreviewPanel } from "./ScenePreviewPanel";
import { Search, Upload, Wand2, ChevronDown, Sparkles, AlertTriangle, RefreshCw } from "lucide-react";
import type { ChecklistItem } from "@engine/asset-engine/AssetChecklist";

function AssetPlanner({ projectId }: { projectId: string }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const checklistQuery = useQuery({ queryKey: ["asset-checklist", projectId], queryFn: () => api.getAssetChecklist(projectId) });

  const generateMutation = useMutation({
    mutationFn: () => api.generateAssetChecklist(projectId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["asset-checklist", projectId] });
      toast.push({ title: "Asset plan generated", variant: "success" });
    },
    onError: (err: Error) => toast.push({ title: "Couldn't generate asset plan", description: err.message, variant: "error" }),
  });

  const checklist = checklistQuery.data?.checklist ?? null;
  const status = checklistQuery.data?.status ?? {};
  const missingRequired = checklistQuery.data?.missingRequired ?? [];

  const itemsByScene = new Map<number, ChecklistItem[]>();
  (checklist?.items ?? []).forEach((item) => {
    const list = itemsByScene.get(item.sceneIndex) ?? [];
    list.push(item);
    itemsByScene.set(item.sceneIndex, list);
  });
  const sceneNumbers = [...itemsByScene.keys()].sort((a, b) => a - b);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" /> AI Asset Director
            </CardTitle>
            <CardDescription>
              {checklist
                ? "Full production checklist generated from your script — upload or skip each item before rendering."
                : "Analyze the script and generate a complete production asset checklist for every scene."}
            </CardDescription>
          </div>
          <Button onClick={() => generateMutation.mutate()} disabled={generateMutation.isPending}>
            {checklist ? <RefreshCw className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
            {generateMutation.isPending ? "Planning…" : checklist ? "Regenerate Plan" : "Generate Asset Plan"}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {!checklist && !checklistQuery.isLoading && (
          <p className="text-sm text-muted">No asset plan yet — click &ldquo;Generate Asset Plan&rdquo; to have the AI Asset Director scan every scene.</p>
        )}

        {missingRequired.length > 0 && (
          <div className="rounded-xl border border-danger/30 bg-danger/5 p-4">
            <p className="text-xs font-medium text-danger flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5" /> {missingRequired.length} required asset{missingRequired.length === 1 ? "" : "s"} missing — render is blocked until resolved
            </p>
            <ul className="mt-2 space-y-1">
              {missingRequired.map((item) => (
                <li key={item.id} className="text-[11px] text-muted">
                  Scene {item.sceneIndex} · {item.name} ({item.category})
                </li>
              ))}
            </ul>
          </div>
        )}

        {sceneNumbers.map((sceneIndex) => {
          const items = itemsByScene.get(sceneIndex)!;
          return (
            <div key={sceneIndex}>
              <p className="text-xs text-white font-medium mb-2">Scene {sceneIndex}</p>
              <div className="space-y-2">
                {items.map((item) => (
                  <ChecklistCard key={item.id} projectId={projectId} item={item} status={status[item.id]} />
                ))}
              </div>
              <ScenePreviewPanel projectId={projectId} beatId={items[0].beatId} sceneLabel={`Scene ${sceneIndex}`} />
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

const UPLOAD_CATEGORIES = ["3d", "logos", "icons", "backgrounds", "glass", "devices", "charts", "money", "particles", "branding"];

type SlotRole = "primary" | "supporting" | "background";

const SLOTS: Array<{ role: SlotRole; label: string; purpose: string; required: boolean }> = [
  { role: "primary", label: "Main Subject", purpose: "The main object the audience should focus on.", required: true },
  { role: "supporting", label: "Supporting Asset", purpose: "A secondary element reinforcing the main subject.", required: false },
  { role: "background", label: "Background Asset", purpose: "Fills the scene behind the main content.", required: false },
];

interface Beat {
  beatId: string;
  headline: string;
  purpose: string;
  durationSeconds: number;
  styleTags: string[];
  assets: Array<{ role: SlotRole; assetName: string; assetType: string }>;
}

export function Step5Assets() {
  const wizard = useWizardStore();
  const projectId = wizard.projectId!;
  const [query, setQuery] = useState("");
  const toast = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadName, setUploadName] = useState("");
  const [uploadCategory, setUploadCategory] = useState("3d");

  const [changingSlot, setChangingSlot] = useState<{ beatId: string; role: SlotRole } | null>(null);
  const [slotQuery, setSlotQuery] = useState("");

  const beatsQuery = useQuery({ queryKey: ["assets", projectId], queryFn: () => api.getAssets(projectId) });
  const searchQuery = useQuery({
    queryKey: ["assets-search", projectId, query],
    queryFn: () => api.getAssets(projectId, query),
    enabled: query.length > 1,
  });
  const slotSearchQuery = useQuery({
    queryKey: ["assets-search", projectId, slotQuery],
    queryFn: () => api.getAssets(projectId, slotQuery),
    enabled: !!changingSlot && slotQuery.length > 1,
  });

  const changeAssetMutation = useMutation({
    mutationFn: (vars: { beatId: string; role: SlotRole; assetType: string; assetName: string }) =>
      api.updateSuggestedAsset(projectId, vars.beatId, vars.role, vars.assetType, vars.assetName),
    onSuccess: (_data, vars) => {
      toast.push({ title: `${vars.assetName} assigned`, description: "Takes effect the next time Build runs.", variant: "success" });
      setChangingSlot(null);
      setSlotQuery("");
      queryClient.invalidateQueries({ queryKey: ["assets", projectId] });
    },
    onError: (err: Error) => toast.push({ title: "Couldn't change asset", description: err.message, variant: "error" }),
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) => api.uploadAsset(projectId, file, uploadName || file.name.replace(/\.[^.]+$/, ""), uploadCategory),
    onSuccess: (res) => {
      toast.push({ title: `Uploaded "${res.asset.name}"`, description: `Now searchable under "${uploadCategory}"`, variant: "success" });
      setUploadName("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      queryClient.invalidateQueries({ queryKey: ["assets-search", projectId] });
    },
    onError: (err: Error) => toast.push({ title: "Upload failed", description: err.message, variant: "error" }),
  });

  const beats: Beat[] = beatsQuery.data?.beats ?? [];

  return (
    <div className="space-y-6">
      <AssetPlanner projectId={projectId} />

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Quick per-scene slots</CardTitle>
              <CardDescription>Main/supporting/background picks the Asset Engine resolved from the library — separate from the AI checklist above, still used at Build time.</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href={`/studio/${projectId}`}>
                <Wand2 className="h-3.5 w-3.5" /> Fine-tune in Studio
              </Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {beats.length === 0 ? (
            <p className="text-sm text-muted">Run analysis first to see detected assets.</p>
          ) : (
            beats.map((beat, i) => (
              <div key={beat.beatId} className="rounded-xl border border-border bg-surface p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-white font-medium">
                    Scene {i + 1} · &ldquo;{beat.headline}&rdquo;
                  </p>
                  <Badge variant="outline">{beat.purpose}</Badge>
                </div>
                <p className="text-[11px] text-muted mt-1">
                  {beat.durationSeconds.toFixed(1)}s · {beat.styleTags.join(" · ")}
                </p>

                <div className="mt-3 space-y-2">
                  {SLOTS.map((slot) => {
                    const assigned = beat.assets.find((a) => a.role === slot.role);
                    const isChanging = changingSlot?.beatId === beat.beatId && changingSlot.role === slot.role;
                    return (
                      <div key={slot.role} className="rounded-lg border border-border/60 bg-background/40 p-3">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs text-white flex items-center gap-1.5">
                              {slot.label}
                              {slot.required && <Badge variant="outline">Required</Badge>}
                            </p>
                            <p className="text-[10px] text-muted mt-0.5">{slot.purpose}</p>
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setChangingSlot(isChanging ? null : { beatId: beat.beatId, role: slot.role });
                              setSlotQuery("");
                            }}
                          >
                            {assigned ? assigned.assetName : "None"} <ChevronDown className="h-3 w-3" />
                          </Button>
                        </div>

                        {isChanging && (
                          <div className="mt-2 pt-2 border-t border-border/60">
                            <Input
                              autoFocus
                              placeholder="Search for a replacement…"
                              value={slotQuery}
                              onChange={(e) => setSlotQuery(e.target.value)}
                              className="text-xs"
                            />
                            {slotSearchQuery.data?.results?.length > 0 && (
                              <div className="grid grid-cols-3 gap-2 mt-2">
                                {slotSearchQuery.data.results.map((r: any) => (
                                  <button
                                    key={`${r.category}-${r.id}`}
                                    onClick={() =>
                                      changeAssetMutation.mutate({ beatId: beat.beatId, role: slot.role, assetType: r.category, assetName: r.name })
                                    }
                                    className="rounded-lg border border-border bg-surface p-2 text-center hover:border-primary/50"
                                  >
                                    <div className="h-10 flex items-center justify-center">
                                      {r.variants[0]?.publicPath && (
                                        <Image src={`/${r.variants[0].publicPath}`} alt={r.name} width={32} height={32} className="object-contain" unoptimized />
                                      )}
                                    </div>
                                    <p className="text-[10px] text-white truncate mt-1">{r.name}</p>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Asset library search</CardTitle>
          <CardDescription>Real-time fuzzy search over the Asset Engine&apos;s library.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
            <Input className="pl-9" placeholder="Search assets (e.g. chatgpt, money, arrow)" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>

          {searchQuery.data?.results?.length > 0 && (
            <div className="grid grid-cols-4 gap-3 mt-4">
              {searchQuery.data.results.map((r: any) => (
                <div key={`${r.category}-${r.id}`} className="rounded-xl border border-border bg-surface p-3 text-center">
                  <div className="h-16 flex items-center justify-center">
                    {r.variants[0]?.publicPath && (
                      <Image
                        src={`/${r.variants[0].publicPath}`}
                        alt={r.name}
                        width={56}
                        height={56}
                        className="object-contain"
                        unoptimized
                      />
                    )}
                  </div>
                  <p className="text-xs text-white mt-1 truncate">{r.name}</p>
                  <p className="text-[10px] text-muted">{r.category}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Upload your own asset</CardTitle>
          <CardDescription>Bring your own 3D renders, realistic images, or original logos — not the built-in placeholder set. SVG, PNG, or WebP.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Name</Label>
              <Input className="mt-1.5" placeholder="e.g. My 3D Robot" value={uploadName} onChange={(e) => setUploadName(e.target.value)} />
            </div>
            <div>
              <Label>Category</Label>
              <Select value={uploadCategory} onValueChange={setUploadCategory}>
                <SelectTrigger className="mt-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {UPLOAD_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept=".svg,.png,.webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) uploadMutation.mutate(file);
              }}
              className="text-xs text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-surfaceStrong file:px-3 file:py-2 file:text-xs file:text-white hover:file:bg-white/10"
            />
            {uploadMutation.isPending && (
              <span className="flex items-center gap-1 text-xs text-muted">
                <Upload className="h-3 w-3 animate-pulse" /> Uploading…
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-between">
        <Button variant="ghost" onClick={wizard.back}>
          Back
        </Button>
        <Button size="lg" onClick={wizard.next}>
          Continue
        </Button>
      </div>
    </div>
  );
}
