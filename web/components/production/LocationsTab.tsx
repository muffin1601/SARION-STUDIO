"use client";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Input, Label } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import type { VisualMemoryDocument } from "@engine/visual-memory/types";
import { MapPin } from "lucide-react";

export function LocationsTab({ projectId, visualMemory }: { projectId: string; visualMemory: VisualMemoryDocument | null }) {
  const [name, setName] = useState("");
  const toast = useToast();
  const queryClient = useQueryClient();

  const generateMutation = useMutation({
    mutationFn: () => api.generateEnvironment(projectId, name),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["visual-memory", projectId] });
      toast.push({ title: `"${name}" added to Visual Memory`, variant: "success" });
      setName("");
    },
    onError: (err: Error) => toast.push({ title: "Couldn't generate location", description: err.message, variant: "error" }),
  });

  const environments = visualMemory?.environments ?? [];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Generate a location</CardTitle>
          <CardDescription>Reused across scenes instead of regenerating the same environment.</CardDescription>
        </CardHeader>
        <CardContent className="flex items-end gap-3">
          <div className="flex-1">
            <Label>Name</Label>
            <Input className="mt-1.5" placeholder="Luxury Startup Office" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <Button onClick={() => generateMutation.mutate()} disabled={!name || generateMutation.isPending}>
            <MapPin className="h-3.5 w-3.5" /> {generateMutation.isPending ? "Scouting…" : "Generate"}
          </Button>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-4">
        {environments.length === 0 && <p className="text-sm text-muted col-span-2">No locations yet.</p>}
        {environments.map((e) => (
          <Card key={e.id}>
            <CardContent className="p-4">
              <p className="text-sm text-white font-medium">{e.name}</p>
              <p className="text-[11px] text-muted mt-1">{e.description}</p>
              <p className="text-[10px] text-muted mt-2">Features: {e.features.join(", ")}</p>
              <p className="text-[10px] text-muted mt-1">
                {e.floorMaterial} · {e.aesthetic}
              </p>
              <p className="text-[10px] text-muted mt-1 italic">{e.lightingNote}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
