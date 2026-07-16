"use client";
import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Textarea } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Waveform } from "./Waveform";
import { useWizardStore } from "@/lib/stores/wizardStore";
import { api } from "@/lib/api";
import { useToast } from "@/components/ui/Toast";
import { Upload, Mic } from "lucide-react";

/**
 * Script and Voice used to be two sequential wizard screens with nothing that actually
 * required them to be sequential — a creator can drop a script and a recording in either
 * order, or at the same time. One screen, two clearly-labeled sections, one Continue that
 * validates both — same two real actions (save script, upload voice), one less step.
 */
export function Step2ScriptVoice() {
  const wizard = useWizardStore();
  const toast = useToast();
  const projectId = wizard.projectId!;
  const [script, setScript] = useState("");
  const [voiceFile, setVoiceFile] = useState<File | null>(null);
  const [voiceUploaded, setVoiceUploaded] = useState(false);

  const scriptQuery = useQuery({ queryKey: ["script", projectId], queryFn: () => api.getScript(projectId) });
  useEffect(() => {
    if (scriptQuery.data?.script) setScript((prev) => prev || scriptQuery.data.script);
  }, [scriptQuery.data]);

  const saveScriptMutation = useMutation({
    mutationFn: () => api.saveScript(projectId, script),
    onError: (err: Error) => toast.push({ title: "Couldn't save script", description: err.message, variant: "error" }),
  });

  const uploadVoiceMutation = useMutation({
    mutationFn: (f: File) => api.uploadVoice(projectId, f),
    onSuccess: () => {
      setVoiceUploaded(true);
      toast.push({ title: "Voiceover uploaded", variant: "success" });
    },
    onError: (err: Error) => toast.push({ title: "Upload failed", description: err.message, variant: "error" }),
  });

  const wordCount = script.trim() ? script.trim().split(/\s+/).length : 0;
  const estimatedSeconds = Math.round((wordCount / 150) * 60);
  const estimatedScenes = Math.max(1, script.split(/[.!?]+/).filter((s) => s.trim()).length);

  const handleScriptUpload = async (file: File) => {
    const text = await file.text();
    setScript(text);
  };

  const handleVoiceFile = (f: File) => {
    setVoiceFile(f);
    setVoiceUploaded(false);
    uploadVoiceMutation.mutate(f);
  };

  const handleContinue = async () => {
    if (!script.trim()) {
      toast.push({ title: "Script is empty", description: "Paste or upload a script first.", variant: "error" });
      return;
    }
    if (!voiceUploaded) {
      toast.push({ title: "No voiceover yet", description: "Upload a narration track first.", variant: "error" });
      return;
    }
    await saveScriptMutation.mutateAsync();
    wizard.next();
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Script</CardTitle>
            <CardDescription>Paste your script, or upload a .txt file.</CardDescription>
          </div>
          <Button variant="outline" size="sm" asChild>
            <label className="cursor-pointer">
              <Upload className="h-3.5 w-3.5" /> Upload
              <input type="file" accept=".txt" className="hidden" onChange={(e) => e.target.files?.[0] && handleScriptUpload(e.target.files[0])} />
            </label>
          </Button>
        </CardHeader>
        <CardContent>
          <Textarea rows={10} value={script} onChange={(e) => setScript(e.target.value)} placeholder="You're probably wasting twenty dollars every month..." />
          <div className="flex items-center gap-4 mt-3 text-xs text-muted">
            <span>{wordCount} words</span>
            <span>~{estimatedSeconds}s narration</span>
            <span>~{estimatedScenes} scenes</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Voice</CardTitle>
          <CardDescription>Upload a narration track (mp3, wav, or m4a).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-surface py-8 cursor-pointer hover:border-primary/40 transition-colors">
            <Mic className="h-6 w-6 text-muted" />
            <span className="text-sm text-muted">{voiceFile ? voiceFile.name : "Click to choose an audio file"}</span>
            <input type="file" accept=".mp3,.wav,.m4a,audio/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleVoiceFile(e.target.files[0])} />
          </label>

          {voiceFile && <Waveform file={voiceFile} />}

          {voiceUploaded && (
            <div className="flex items-center gap-2 text-sm text-success">
              <Upload className="h-4 w-4" /> Saved to project
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-between">
        <Button variant="ghost" onClick={wizard.back}>
          Back
        </Button>
        <Button size="lg" onClick={handleContinue} disabled={saveScriptMutation.isPending}>
          {saveScriptMutation.isPending ? "Saving…" : "Continue"}
        </Button>
      </div>
    </div>
  );
}
