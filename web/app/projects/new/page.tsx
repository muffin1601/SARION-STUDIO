"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useWizardStore } from "@/lib/stores/wizardStore";
import { StepIndicator } from "@/components/wizard/StepIndicator";
import { Step1Basics } from "@/components/wizard/Step1Basics";
import { Step2ScriptVoice } from "@/components/wizard/Step2ScriptVoice";
import { Step4Analysis } from "@/components/wizard/Step4Analysis";
import { Step5Assets } from "@/components/wizard/Step5Assets";
import { Step7Export } from "@/components/wizard/Step7Export";

// The permanent Studio already has a real, full-featured Preview (CenterPreview) — a
// wizard-only preview step duplicated that with none of the Studio's controls, and gated
// Export behind an extra screen. Export itself builds the composition on demand if it
// doesn't exist yet (same fallback `thumbnail.ts`/`runExportPipeline` already use), so
// nothing is lost by going straight from Assets to Export. Script and Voice are similarly
// combined into one screen — nothing required them to be sequential.
const STEPS = [Step1Basics, Step2ScriptVoice, Step4Analysis, Step5Assets, Step7Export];

export default function NewProjectPage() {
  const step = useWizardStore((s) => s.step);
  const Current = STEPS[step - 1];

  return (
    <div className="max-w-3xl mx-auto px-8 py-10">
      <div className="flex justify-center mb-10">
        <StepIndicator />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -16 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
        >
          <Current />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
