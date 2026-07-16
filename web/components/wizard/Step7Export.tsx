"use client";
import { useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { useWizardStore } from "@/lib/stores/wizardStore";
import { ExportPanel } from "@/components/export/ExportPanel";

export function Step7Export() {
  const wizard = useWizardStore();
  const projectId = wizard.projectId!;
  const [done, setDone] = useState(false);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Export</CardTitle>
          <CardDescription>Renders the real composition via @remotion/renderer — an actual MP4, not a preview capture.</CardDescription>
        </CardHeader>
        <CardContent>
          <ExportPanel projectId={projectId} onComplete={() => setDone(true)} />
        </CardContent>
      </Card>

      <div className="flex justify-between">
        <Button variant="ghost" onClick={wizard.back}>
          Back
        </Button>
        {done && (
          <Button asChild size="lg">
            <Link href={`/projects/${projectId}`}>Go to project</Link>
          </Button>
        )}
      </div>
    </div>
  );
}
