"use client";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { STEP_LABELS, useWizardStore } from "@/lib/stores/wizardStore";
import { cn } from "@/lib/utils";

export function StepIndicator() {
  const step = useWizardStore((s) => s.step);

  return (
    <div className="flex items-center gap-2">
      {STEP_LABELS.map((label, i) => {
        const n = i + 1;
        const active = n === step;
        const done = n < step;
        return (
          <div key={label} className="flex items-center gap-2">
            <div className="flex flex-col items-center gap-1.5">
              <div
                className={cn(
                  "h-7 w-7 rounded-full flex items-center justify-center text-xs font-medium border transition-colors",
                  active && "border-primary bg-primary/15 text-primary",
                  done && "border-success bg-success/15 text-success",
                  !active && !done && "border-border text-muted"
                )}
              >
                {done ? <Check className="h-3.5 w-3.5" /> : n}
              </div>
              <span className={cn("text-[10px]", active ? "text-white" : "text-muted")}>{label}</span>
            </div>
            {n < STEP_LABELS.length && (
              <div className="w-8 h-px bg-border relative -mt-4">
                {done && <motion.div layoutId="wizard-progress" className="absolute inset-0 bg-success" />}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
