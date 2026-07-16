"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import * as Dialog from "@radix-ui/react-dialog";
import { Search, Clapperboard, FolderKanban } from "lucide-react";
import { api } from "@/lib/api";
import { useEditorStore } from "@/lib/stores/editorStore";
import type { ProjectConfig } from "@engine/types";

export function CommandPalette({ projectId, config }: { projectId: string; config: ProjectConfig | null }) {
  const open = useEditorStore((s) => s.commandPaletteOpen);
  const toggle = useEditorStore((s) => s.toggleCommandPalette);
  const selectScene = useEditorStore((s) => s.selectScene);
  const setCurrentFrame = useEditorStore((s) => s.setCurrentFrame);
  const [query, setQuery] = useState("");
  const router = useRouter();

  const projectsQuery = useQuery({ queryKey: ["projects"], queryFn: api.listProjects, enabled: open });

  const sceneResults = useMemo(() => {
    if (!config) return [];
    const q = query.toLowerCase();
    return config.scenes.filter((s) => s.headline.toLowerCase().includes(q) || s.role.includes(q));
  }, [config, query]);

  const projectResults = useMemo(() => {
    const projects = projectsQuery.data?.projects ?? [];
    const q = query.toLowerCase();
    return projects.filter((p) => p.name.toLowerCase().includes(q) && p.id !== projectId);
  }, [projectsQuery.data, query, projectId]);

  return (
    <Dialog.Root open={open} onOpenChange={(v) => toggle(v)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40" />
        <Dialog.Content className="fixed left-1/2 top-[18%] -translate-x-1/2 w-full max-w-lg z-50 glass-panel rounded-2xl shadow-glass overflow-hidden">
          <Dialog.Title className="sr-only">Search</Dialog.Title>
          <div className="flex items-center gap-2 px-4 h-12 border-b border-border">
            <Search className="h-4 w-4 text-muted" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search scenes, projects…"
              className="flex-1 bg-transparent outline-none text-sm text-white placeholder:text-muted/70"
            />
            <kbd className="text-[10px] text-muted border border-border rounded px-1.5 py-0.5">Esc</kbd>
          </div>

          <div className="max-h-80 overflow-y-auto p-2">
            {sceneResults.length > 0 && (
              <div className="mb-2">
                <p className="text-[10px] uppercase tracking-wide text-muted px-2 py-1">Scenes in this project</p>
                {sceneResults.map((scene) => (
                  <button
                    key={scene.id}
                    onClick={() => {
                      selectScene(scene.id);
                      setCurrentFrame(scene.startFrame);
                      toggle(false);
                    }}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-white hover:bg-white/10 text-left"
                  >
                    <Clapperboard className="h-3.5 w-3.5 text-muted shrink-0" />
                    <span className="truncate">{scene.headline}</span>
                  </button>
                ))}
              </div>
            )}

            {projectResults.length > 0 && (
              <div>
                <p className="text-[10px] uppercase tracking-wide text-muted px-2 py-1">Other projects</p>
                {projectResults.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      toggle(false);
                      router.push(`/studio/${p.id}`);
                    }}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-white hover:bg-white/10 text-left"
                  >
                    <FolderKanban className="h-3.5 w-3.5 text-muted shrink-0" />
                    <span className="truncate">{p.name}</span>
                  </button>
                ))}
              </div>
            )}

            {query && sceneResults.length === 0 && projectResults.length === 0 && (
              <p className="text-xs text-muted px-2 py-4 text-center">No results for &ldquo;{query}&rdquo;</p>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
