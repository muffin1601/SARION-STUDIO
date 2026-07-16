"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { api } from "@/lib/api";
import type { VisualMemoryDocument } from "@engine/visual-memory/types";
import { Lock, Unlock } from "lucide-react";

export function VisualMemoryLockTab({ projectId, visualMemory }: { projectId: string; visualMemory: VisualMemoryDocument | null }) {
  const queryClient = useQueryClient();
  const lockCharacterMutation = useMutation({
    mutationFn: ({ id, locked }: { id: string; locked: boolean }) => api.setCharacterLock(projectId, id, locked),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["visual-memory", projectId] }),
  });
  const lockEnvironmentMutation = useMutation({
    mutationFn: ({ id, locked }: { id: string; locked: boolean }) => api.setEnvironmentLock(projectId, id, locked),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["visual-memory", projectId] }),
  });

  const characters = visualMemory?.characters ?? [];
  const environments = visualMemory?.environments ?? [];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Character Lock</CardTitle>
          <CardDescription>Locked characters must stay consistent — future generation requests that drift from their real profile fields are flagged.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {characters.length === 0 && <p className="text-sm text-muted">No characters yet.</p>}
          {characters.map((c) => (
            <div key={c.id} className="flex items-center justify-between rounded-lg border border-border/60 bg-background/40 px-3 py-2 text-xs">
              <span className="text-white">{c.name} <Badge variant="outline">{c.brandRole}</Badge></span>
              <Button size="sm" variant="ghost" onClick={() => lockCharacterMutation.mutate({ id: c.id, locked: !c.locked })}>
                {c.locked ? <Lock className="h-3.5 w-3.5 text-primary" /> : <Unlock className="h-3.5 w-3.5" />} {c.locked ? "Locked" : "Lock"}
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Environment Lock</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {environments.length === 0 && <p className="text-sm text-muted">No environments yet.</p>}
          {environments.map((e) => (
            <div key={e.id} className="flex items-center justify-between rounded-lg border border-border/60 bg-background/40 px-3 py-2 text-xs">
              <span className="text-white">{e.name}</span>
              <Button size="sm" variant="ghost" onClick={() => lockEnvironmentMutation.mutate({ id: e.id, locked: !e.locked })}>
                {e.locked ? <Lock className="h-3.5 w-3.5 text-primary" /> : <Unlock className="h-3.5 w-3.5" />} {e.locked ? "Locked" : "Lock"}
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
