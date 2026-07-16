"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";
import type { GenerationQueueItem } from "@engine/generation-engine/types";
import { Pin, Check, X } from "lucide-react";

const STATUS_VARIANT: Record<string, "default" | "success" | "danger" | "warning" | "outline"> = {
  queued: "outline",
  running: "warning",
  succeeded: "success",
  failed: "danger",
  cancelled: "outline",
  retrying: "warning",
};

export function QueueTab({ projectId, queue }: { projectId: string; queue: GenerationQueueItem[] }) {
  const queryClient = useQueryClient();
  const approveMutation = useMutation({
    mutationFn: (itemId: string) => api.approveGenerationItem(projectId, itemId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["generation", projectId] }),
  });
  const rejectMutation = useMutation({
    mutationFn: (itemId: string) => api.rejectGenerationItem(projectId, itemId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["generation", projectId] }),
  });
  const pinMutation = useMutation({
    mutationFn: ({ itemId, pinned }: { itemId: string; pinned: boolean }) => api.pinGenerationItem(projectId, itemId, pinned),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["generation", projectId] }),
  });

  if (queue.length === 0) return <p className="text-sm text-muted">No generation requests yet — click &ldquo;Run Generation&rdquo; above (requires a Production Blueprint first).</p>;

  return (
    <div className="space-y-2">
      {queue.map((item) => (
        <Card key={item.id}>
          <CardContent className="p-4 flex items-center justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm text-white font-medium truncate">{item.request.subject}</p>
                <Badge variant={STATUS_VARIANT[item.status] ?? "outline"}>{item.status}</Badge>
                {item.pinned && <Pin className="h-3 w-3 text-primary" />}
              </div>
              <p className="text-[11px] text-muted mt-1">
                {item.request.modality} · {item.request.priority} priority · attempt {item.attempt} · shot {item.request.shotId}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <Button size="sm" variant="ghost" onClick={() => approveMutation.mutate(item.id)}>
                <Check className="h-3.5 w-3.5" />
              </Button>
              <Button size="sm" variant="ghost" onClick={() => rejectMutation.mutate(item.id)}>
                <X className="h-3.5 w-3.5" />
              </Button>
              <Button size="sm" variant="ghost" onClick={() => pinMutation.mutate({ itemId: item.id, pinned: !item.pinned })}>
                <Pin className="h-3.5 w-3.5" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
