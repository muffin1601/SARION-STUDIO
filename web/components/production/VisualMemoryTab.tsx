"use client";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Input, Label } from "@/components/ui/Input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import type { VisualMemoryDocument } from "@engine/visual-memory/types";

const CATEGORIES = ["tech", "furniture", "personal", "branding", "other"];

export function VisualMemoryTab({ projectId, visualMemory }: { projectId: string; visualMemory: VisualMemoryDocument | null }) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState("tech");
  const [description, setDescription] = useState("");
  const toast = useToast();
  const queryClient = useQueryClient();

  const addPropMutation = useMutation({
    mutationFn: () => api.addProp(projectId, name, category, description),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["visual-memory", projectId] });
      toast.push({ title: `"${name}" added to Prop Library`, variant: "success" });
      setName("");
      setDescription("");
    },
    onError: (err: Error) => toast.push({ title: "Couldn't add prop", description: err.message, variant: "error" }),
  });

  const props = visualMemory?.props ?? [];
  const generatedShots = visualMemory?.generatedShots ?? [];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Prop library</CardTitle>
          <CardDescription>{props.length} reusable prop(s) — {props.filter((p) => p.reusable).length} default, {props.filter((p) => !p.reusable).length} project-added.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <Label>Name</Label>
              <Input className="mt-1.5" placeholder="Whiteboard" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="w-40">
              <Label>Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1">
              <Label>Description</Label>
              <Input className="mt-1.5" placeholder="Glass whiteboard with markers" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <Button onClick={() => addPropMutation.mutate()} disabled={!name || !description || addPropMutation.isPending}>
              Add
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {props.map((p) => (
              <Badge key={p.id} variant="outline">{p.name} · {p.category}</Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Generated shots memory</CardTitle>
          <CardDescription>{generatedShots.length} shot(s) recorded — reused automatically when the same character/environment/lighting combination recurs.</CardDescription>
        </CardHeader>
        <CardContent>
          {generatedShots.length === 0 ? (
            <p className="text-sm text-muted">No generated shots recorded yet.</p>
          ) : (
            <div className="space-y-1.5">
              {generatedShots.map((s) => (
                <div key={s.shotId} className="text-[11px] text-muted rounded-lg border border-border/60 bg-background/40 px-3 py-2">
                  {s.shotType} · {s.lighting} · key: {s.contentKey}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
