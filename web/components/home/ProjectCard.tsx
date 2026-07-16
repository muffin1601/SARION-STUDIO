"use client";
import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/Dialog";
import { ContextMenu, useContextMenu } from "@/components/ui/ContextMenu";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { formatRelativeTime } from "@/lib/utils";
import type { ProjectSummary } from "@/lib/engineBridge/types";
import { Clapperboard, CheckCircle2, Circle, Wand2, MoreVertical, Trash2 } from "lucide-react";

const STAGE_ORDER: Array<{ key: keyof ProjectSummary; label: string }> = [
  { key: "hasScript", label: "Script" },
  { key: "hasVoice", label: "Voice" },
  { key: "hasStory", label: "Story" },
  { key: "hasDirection", label: "Director" },
  { key: "hasConfig", label: "Preview-ready" },
];

export function ProjectCard({ project }: { project: ProjectSummary }) {
  const { point, onContextMenu, close } = useContextMenu();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const queryClient = useQueryClient();
  const { push } = useToast();

  const deleteMutation = useMutation({
    mutationFn: () => api.deleteProject(project.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      queryClient.invalidateQueries({ queryKey: ["stats"] });
      push({ title: "Project deleted", variant: "success" });
    },
    onError: () => {
      push({ title: "Failed to delete project", variant: "error" });
    },
  });

  return (
    <motion.div whileHover={{ y: -3 }} transition={{ type: "spring", stiffness: 300, damping: 24 }}>
      <Link href={`/projects/${project.id}`}>
        <Card className="p-5 h-full hover:border-primary/40 transition-colors cursor-pointer">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-display font-semibold text-white">{project.name}</h3>
              <p className="text-xs text-muted mt-1">
                {project.format === "short" ? "Short" : "Long-form"} · {project.platform} · updated {formatRelativeTime(project.updatedAt)}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {project.latestQualityScore !== undefined && (
                <Badge variant={project.latestQualityScore >= 90 ? "success" : "warning"}>{project.latestQualityScore}/100</Badge>
              )}
              <button
                type="button"
                aria-label="Project options"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const rect = e.currentTarget.getBoundingClientRect();
                  onContextMenu({
                    ...e,
                    clientX: rect.right,
                    clientY: rect.bottom,
                    preventDefault: () => {},
                    stopPropagation: () => {},
                  } as unknown as React.MouseEvent);
                }}
                className="text-muted hover:text-white p-1 -m-1 rounded"
              >
                <MoreVertical className="h-4 w-4" />
              </button>
            </div>
          </div>

          {project.thumbnailText && <p className="mt-3 text-sm text-white/80 line-clamp-2">&ldquo;{project.thumbnailText}&rdquo;</p>}

          <div className="mt-4 flex flex-wrap gap-2">
            {STAGE_ORDER.map(({ key, label }) => {
              const done = Boolean(project[key]);
              return (
                <span key={label} className="inline-flex items-center gap-1 text-[11px] text-muted">
                  {done ? <CheckCircle2 className="h-3 w-3 text-success" /> : <Circle className="h-3 w-3 text-white/20" />}
                  {label}
                </span>
              );
            })}
          </div>

          <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <Clapperboard className="h-3.5 w-3.5" /> {project.renderCount} render{project.renderCount === 1 ? "" : "s"}
            </span>
            {project.hasConfig && (
              <Link
                href={`/studio/${project.id}`}
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-1 text-primary hover:underline"
              >
                <Wand2 className="h-3.5 w-3.5" /> Open in Studio
              </Link>
            )}
          </div>
        </Card>
      </Link>

      <ContextMenu
        point={point}
        onClose={close}
        items={[
          {
            label: "Delete project",
            icon: Trash2,
            danger: true,
            onSelect: () => setConfirmOpen(true),
          },
        ]}
      />

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent onClick={(e) => e.stopPropagation()}>
          <DialogTitle className="text-white font-display font-semibold">Delete &ldquo;{project.name}&rdquo;?</DialogTitle>
          <DialogDescription className="text-sm text-muted mt-2">
            This permanently deletes the project, its script, story, direction, config, and renders. This can&rsquo;t be undone.
          </DialogDescription>
          <div className="flex justify-end gap-2 mt-6">
            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={deleteMutation.isPending}
              onClick={() => {
                deleteMutation.mutate(undefined, { onSuccess: () => setConfirmOpen(false) });
              }}
            >
              {deleteMutation.isPending ? "Deleting…" : "Delete"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
