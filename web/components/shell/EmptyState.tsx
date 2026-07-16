"use client";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/Button";
import styles from "./EmptyState.module.css";

interface Props {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

/** The shared "nothing here yet" replacement — every panel in the redesigned shell uses
 * this instead of a bare "coming soon" string, per the redesign brief's "no empty states,
 * show onboarding instead" principle. */
export function EmptyState({ icon: Icon, title, description, actionLabel, onAction }: Props) {
  return (
    <div className={styles.root}>
      <div className={styles.iconWrap}>
        <Icon size={20} />
      </div>
      <p className={styles.title}>{title}</p>
      <p className={styles.description}>{description}</p>
      {actionLabel && onAction && (
        <Button size="sm" onClick={onAction} className={styles.action}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
