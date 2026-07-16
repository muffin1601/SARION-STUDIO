"use client";
import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/Card";
import { Input, Label } from "@/components/ui/Input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";
import { useToast } from "@/components/ui/Toast";
import type { StudioSettings } from "@/lib/engineBridge/settings";

export default function SettingsPage() {
  const toast = useToast();
  const settingsQuery = useQuery({ queryKey: ["settings"], queryFn: api.getSettings });
  const presetsQuery = useQuery({ queryKey: ["presets"], queryFn: api.getPresets });
  const [form, setForm] = useState<StudioSettings | null>(null);

  useEffect(() => {
    if (settingsQuery.data?.settings && !form) setForm(settingsQuery.data.settings);
  }, [settingsQuery.data, form]);

  const saveMutation = useMutation({
    mutationFn: (patch: Partial<StudioSettings>) => api.saveSettings(patch),
    onSuccess: () => toast.push({ title: "Settings saved", variant: "success" }),
    onError: (err: Error) => toast.push({ title: "Couldn't save settings", description: err.message, variant: "error" }),
  });

  if (!form) return null;
  const presets = presetsQuery.data;

  return (
    <div className="max-w-2xl mx-auto px-8 py-10 space-y-6">
      <h1 className="font-display text-2xl font-semibold text-white">Settings</h1>

      <Card>
        <CardHeader>
          <CardTitle>Defaults</CardTitle>
          <CardDescription>Applied to every new project unless overridden in the wizard.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          <SettingSelect label="Default theme" value={form.defaultThemeId} options={presets?.themes} onChange={(v) => setForm({ ...form, defaultThemeId: v })} />
          <SettingSelect label="Default motion pack" value={form.defaultMotionPackId} options={presets?.motionPacks} onChange={(v) => setForm({ ...form, defaultMotionPackId: v })} />
          <SettingSelect label="Default caption style" value={form.defaultCaptionStyleId} options={presets?.captionStyles} onChange={(v) => setForm({ ...form, defaultCaptionStyleId: v })} />
          <SettingSelect label="Default director mode" value={form.defaultDirectorModeId} options={presets?.directorModes} onChange={(v) => setForm({ ...form, defaultDirectorModeId: v })} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Brand</CardTitle>
          <CardDescription>Used by the AI Director&apos;s Brand Director for consistency checks.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          <div>
            <Label>Primary color</Label>
            <Input className="mt-1.5" value={form.brandPrimaryColor} onChange={(e) => setForm({ ...form, brandPrimaryColor: e.target.value })} />
          </div>
          <div>
            <Label>Accent color</Label>
            <Input className="mt-1.5" value={form.brandAccentColor} onChange={(e) => setForm({ ...form, brandAccentColor: e.target.value })} />
          </div>
          <div>
            <Label>Heading font</Label>
            <Input className="mt-1.5" value={form.brandFontHeading} onChange={(e) => setForm({ ...form, brandFontHeading: e.target.value })} />
          </div>
          <div>
            <Label>Body font</Label>
            <Input className="mt-1.5" value={form.brandFontBody} onChange={(e) => setForm({ ...form, brandFontBody: e.target.value })} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>AI Copilot</CardTitle>
          <CardDescription>
            Gemini reasons; SARION&apos;s existing engines execute every edit. The API key itself is never stored here —
            set <code>GEMINI_API_KEY</code> in <code>web/.env.local</code> (see src/copilot/README.md).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          <div className="col-span-2 flex items-center gap-2 text-xs">
            <span className="text-muted">GEMINI_API_KEY:</span>
            <span className={settingsQuery.data?.geminiKeyConfigured ? "text-success" : "text-danger"}>
              {settingsQuery.data?.geminiKeyConfigured ? "configured" : "not set"}
            </span>
          </div>
          <div>
            <Label>Model</Label>
            <Input className="mt-1.5" value={form.copilotModel} onChange={(e) => setForm({ ...form, copilotModel: e.target.value })} />
          </div>
          <div>
            <Label>Temperature</Label>
            <Input
              className="mt-1.5"
              type="number"
              step="0.1"
              min="0"
              max="2"
              value={form.copilotTemperature}
              onChange={(e) => setForm({ ...form, copilotTemperature: parseFloat(e.target.value) || 0 })}
            />
          </div>
          <div>
            <Label>Max tokens</Label>
            <Input
              className="mt-1.5"
              type="number"
              min="256"
              value={form.copilotMaxTokens}
              onChange={(e) => setForm({ ...form, copilotMaxTokens: parseInt(e.target.value, 10) || 256 })}
            />
          </div>
          <div className="flex items-end pb-1.5">
            <label className="flex items-center gap-2 text-sm text-white">
              <input
                type="checkbox"
                checked={form.copilotStreaming}
                onChange={(e) => setForm({ ...form, copilotStreaming: e.target.checked })}
                className="accent-primary"
              />
              Stream reasoning live
            </label>
          </div>
          <div className="col-span-2">
            <Label>System prompt override (optional)</Label>
            <textarea
              className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-white outline-none focus:border-primary/60 resize-none"
              rows={3}
              value={form.copilotSystemPromptOverride ?? ""}
              onChange={(e) => setForm({ ...form, copilotSystemPromptOverride: e.target.value || undefined })}
            />
          </div>
        </CardContent>
        <CardFooter>
          <span className="text-xs text-muted">Output folder: {form.outputFolder}</span>
          <Button onClick={() => saveMutation.mutate(form)} disabled={saveMutation.isPending}>
            {saveMutation.isPending ? "Saving…" : "Save settings"}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}

function SettingSelect({ label, value, options, onChange }: { label: string; value: string; options?: Array<{ id: string; name: string }>; onChange: (v: string) => void }) {
  return (
    <div>
      <Label>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="mt-1.5">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(options ?? []).map((o) => (
            <SelectItem key={o.id} value={o.id}>
              {o.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
