"use client";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Input, Label } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import type { VisualMemoryDocument } from "@engine/visual-memory/types";
import { UserPlus } from "lucide-react";

export function CharactersTab({ projectId, visualMemory }: { projectId: string; visualMemory: VisualMemoryDocument | null }) {
  const [name, setName] = useState("");
  const [brandRole, setBrandRole] = useState("");
  const toast = useToast();
  const queryClient = useQueryClient();

  const generateMutation = useMutation({
    mutationFn: () => api.generateCharacter(projectId, name, brandRole),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["visual-memory", projectId] });
      toast.push({ title: `"${name}" added to Visual Memory`, variant: "success" });
      setName("");
      setBrandRole("");
    },
    onError: (err: Error) => toast.push({ title: "Couldn't generate character", description: err.message, variant: "error" }),
  });

  const characters = visualMemory?.characters ?? [];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Generate a character</CardTitle>
          <CardDescription>Reused automatically across every shot that references them by name.</CardDescription>
        </CardHeader>
        <CardContent className="flex items-end gap-3">
          <div className="flex-1">
            <Label>Name</Label>
            <Input className="mt-1.5" placeholder="Sarah" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="flex-1">
            <Label>Brand role</Label>
            <Input className="mt-1.5" placeholder="Founder" value={brandRole} onChange={(e) => setBrandRole(e.target.value)} />
          </div>
          <Button onClick={() => generateMutation.mutate()} disabled={!name || !brandRole || generateMutation.isPending}>
            <UserPlus className="h-3.5 w-3.5" /> {generateMutation.isPending ? "Casting…" : "Generate"}
          </Button>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-4">
        {characters.length === 0 && <p className="text-sm text-muted col-span-2">No characters yet.</p>}
        {characters.map((c) => (
          <Card key={c.id}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-white font-medium">{c.name}</p>
                <Badge variant="outline">{c.brandRole}</Badge>
              </div>
              <p className="text-[11px] text-muted mt-2">
                {c.age} · {c.hair} hair · {c.voice} ({c.accent})
              </p>
              <p className="text-[11px] text-muted mt-1">{c.clothes}</p>
              {c.accessories.length > 0 && <p className="text-[10px] text-muted mt-1">Accessories: {c.accessories.join(", ")}</p>}
              {c.expressions.length > 0 && <p className="text-[10px] text-muted mt-1">Expressions: {c.expressions.join(", ")}</p>}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
