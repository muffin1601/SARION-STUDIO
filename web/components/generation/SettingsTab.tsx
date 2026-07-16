"use client";
import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Input, Label } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";

export function SettingsTab() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const settingsQuery = useQuery({ queryKey: ["settings"], queryFn: api.getSettings });
  const [maxRetries, setMaxRetries] = useState(3);
  const [scoreThreshold, setScoreThreshold] = useState(70);

  useEffect(() => {
    if (settingsQuery.data) {
      setMaxRetries(settingsQuery.data.settings.generationMaxRetries);
      setScoreThreshold(settingsQuery.data.settings.generationScoreThreshold);
    }
  }, [settingsQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () => api.saveSettings({ generationMaxRetries: maxRetries, generationScoreThreshold: scoreThreshold }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      toast.push({ title: "Generation settings saved", variant: "success" });
    },
    onError: (err: Error) => toast.push({ title: "Couldn't save settings", description: err.message, variant: "error" }),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Generation Engine settings</CardTitle>
        <CardDescription>Controls the real retry/quality-gate logic in GenerationRetryManager.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label>Max retries</Label>
            <Input className="mt-1.5" type="number" min={0} max={10} value={maxRetries} onChange={(e) => setMaxRetries(Number(e.target.value))} />
          </div>
          <div>
            <Label>Quality score threshold (0-100)</Label>
            <Input className="mt-1.5" type="number" min={0} max={100} value={scoreThreshold} onChange={(e) => setScoreThreshold(Number(e.target.value))} />
          </div>
        </div>
        <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
          {saveMutation.isPending ? "Saving…" : "Save"}
        </Button>
      </CardContent>
    </Card>
  );
}
