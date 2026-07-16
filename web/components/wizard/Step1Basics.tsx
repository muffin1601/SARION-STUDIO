"use client";
import { useForm, Controller } from "react-hook-form";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Input, Label } from "@/components/ui/Input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { useWizardStore, type WizardState } from "@/lib/stores/wizardStore";
import { api } from "@/lib/api";
import { useToast } from "@/components/ui/Toast";

interface FormValues {
  projectName: string;
  format: WizardState["format"];
  aspectRatio: WizardState["aspectRatio"];
  platform: WizardState["platform"];
  resolution: WizardState["resolution"];
  fps: WizardState["fps"];
  themeId: string;
  motionPackId: string;
  captionStyleId: string;
  directorModeId: string;
}

export function Step1Basics() {
  const wizard = useWizardStore();
  const toast = useToast();
  const presetsQuery = useQuery({ queryKey: ["presets"], queryFn: api.getPresets });

  const { control, register, handleSubmit, watch } = useForm<FormValues>({
    defaultValues: {
      projectName: wizard.projectName,
      format: wizard.format,
      aspectRatio: wizard.aspectRatio,
      platform: wizard.platform,
      resolution: wizard.resolution,
      fps: wizard.fps,
      themeId: wizard.themeId,
      motionPackId: wizard.motionPackId,
      captionStyleId: wizard.captionStyleId,
      directorModeId: wizard.directorModeId,
    },
  });

  const format = watch("format");

  const createMutation = useMutation({
    mutationFn: (values: FormValues) =>
      api.createProject({
        ...values,
        aspectRatio: values.format === "long" ? "16:9" : values.aspectRatio,
      }),
    onSuccess: ({ project }) => {
      wizard.setField("projectId", project.projectId);
      wizard.setField("projectName", project.projectName);
      toast.push({ title: "Project created", description: project.projectName, variant: "success" });
      wizard.next();
    },
    onError: (err: Error) => toast.push({ title: "Couldn't create project", description: err.message, variant: "error" }),
  });

  const onSubmit = (values: FormValues) => {
    Object.entries(values).forEach(([k, v]) => wizard.setField(k as keyof WizardState, v as never));
    createMutation.mutate(values);
  };

  const presets = presetsQuery.data;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Project basics</CardTitle>
          <CardDescription>Name your project and pick the format.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div>
            <Label htmlFor="projectName">Project name</Label>
            <Input id="projectName" className="mt-1.5" placeholder="Stop Paying for ChatGPT Until You Watch This" {...register("projectName", { required: true })} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Video type</Label>
              <Controller
                control={control}
                name="format"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className="mt-1.5">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="short">Short (9:16)</SelectItem>
                      <SelectItem value="long">Long form (16:9)</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div>
              <Label>Platform</Label>
              <Controller
                control={control}
                name="platform"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className="mt-1.5">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="shorts">YouTube Shorts</SelectItem>
                      <SelectItem value="tiktok">TikTok</SelectItem>
                      <SelectItem value="instagram">Instagram Reels</SelectItem>
                      <SelectItem value="long">YouTube Long Form</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            {format !== "long" && (
              <div>
                <Label>Aspect ratio</Label>
                <Controller
                  control={control}
                  name="aspectRatio"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger className="mt-1.5">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="9:16">9:16 Vertical</SelectItem>
                        <SelectItem value="1:1">1:1 Square</SelectItem>
                        <SelectItem value="16:9">16:9 Landscape</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            )}

            <div>
              <Label>Resolution</Label>
              <Controller
                control={control}
                name="resolution"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className="mt-1.5">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1080p">1080p</SelectItem>
                      <SelectItem value="1440p">1440p</SelectItem>
                      <SelectItem value="4K">4K</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div>
              <Label>Frame rate</Label>
              <Controller
                control={control}
                name="fps"
                render={({ field }) => (
                  <Select value={String(field.value)} onValueChange={(v) => field.onChange(Number(v))}>
                    <SelectTrigger className="mt-1.5">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="24">24 fps</SelectItem>
                      <SelectItem value="30">30 fps</SelectItem>
                      <SelectItem value="60">60 fps</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Creative direction</CardTitle>
          <CardDescription>Pulled live from the Rendering/Motion/Director engines&apos; own preset lists.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          <PresetSelect label="Theme" name="themeId" control={control} options={presets?.themes} />
          <PresetSelect label="Motion pack" name="motionPackId" control={control} options={presets?.motionPacks} />
          <PresetSelect label="Caption style" name="captionStyleId" control={control} options={presets?.captionStyles} />
          <PresetSelect label="Director mode" name="directorModeId" control={control} options={presets?.directorModes} />
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={createMutation.isPending}>
          {createMutation.isPending ? "Creating…" : "Continue"}
        </Button>
      </div>
    </form>
  );
}

function PresetSelect({ label, name, control, options }: { label: string; name: keyof FormValues; control: any; options?: Array<{ id: string; name: string }> }) {
  return (
    <div>
      <Label>{label}</Label>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <Select value={field.value as string} onValueChange={field.onChange}>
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
        )}
      />
    </div>
  );
}
