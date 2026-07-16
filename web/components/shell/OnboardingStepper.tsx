"use client";
import Link from "next/link";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import styles from "./OnboardingStepper.module.css";
import { cn } from "@/lib/utils";

interface Props {
  projectId: string;
  hasScript: boolean;
  hasVoice: boolean;
  hasStory: boolean;
  hasDirection: boolean;
  hasConfig: boolean;
}

/** Shown in the Studio's center area instead of a preview when a project doesn't have
 * `project.config.json` yet — every step reflects the project's REAL pipeline state
 * (hasScript/hasVoice/hasStory/hasDirection/hasConfig from the project API), not a
 * generic checklist. Links back to the project overview page, where each of these
 * steps' real actions (Script/Voice/Analyze/Assets/Build/Export) already live. */
export function OnboardingStepper({ projectId, hasScript, hasVoice, hasStory, hasDirection, hasConfig }: Props) {
  const steps = [
    { label: "Paste script", done: hasScript },
    { label: "Generate scenes", done: hasStory },
    { label: "Upload assets", done: hasVoice },
    { label: "AI direction", done: hasDirection },
    { label: "Review timeline", done: hasConfig },
    { label: "Export", done: false },
  ];
  const activeIndex = steps.findIndex((s) => !s.done);

  return (
    <div className={styles.root}>
      <div className={styles.heading}>
        <p className={styles.title}>Let&apos;s build this video</p>
        <p className={styles.subtitle}>Finish these steps on the project overview page — the Studio unlocks once Build has run.</p>
      </div>

      <div className={styles.steps}>
        {steps.map((step, i) => (
          <div key={step.label} style={{ display: "flex", alignItems: "flex-start" }}>
            <div className={styles.step}>
              <div className={cn(styles.stepCircle, step.done && styles.done, i === activeIndex && styles.active)}>
                {step.done ? <Check size={16} /> : i + 1}
              </div>
              <span className={styles.stepLabel}>{step.label}</span>
            </div>
            {i < steps.length - 1 && <div className={styles.connector} />}
          </div>
        ))}
      </div>

      <Button asChild>
        <Link href={`/projects/${projectId}`}>Continue where you left off</Link>
      </Button>
    </div>
  );
}
