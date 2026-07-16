import { create } from "zustand";

export interface WizardState {
  step: number;
  projectId: string | null;
  projectName: string;
  format: "short" | "long";
  aspectRatio: "9:16" | "16:9" | "1:1";
  resolution: "1080p" | "1440p" | "4K";
  fps: 24 | 30 | 60;
  platform: "shorts" | "tiktok" | "instagram" | "long";
  themeId: string;
  motionPackId: string;
  captionStyleId: string;
  directorModeId: string;
  analyzeJobId: string | null;
  exportJobId: string | null;

  setField: <K extends keyof WizardState>(key: K, value: WizardState[K]) => void;
  goTo: (step: number) => void;
  next: () => void;
  back: () => void;
  reset: () => void;
}

const DEFAULTS = {
  step: 1,
  projectId: null,
  projectName: "",
  format: "short" as const,
  aspectRatio: "9:16" as const,
  resolution: "1080p" as const,
  fps: 30 as const,
  platform: "shorts" as const,
  themeId: "sarion",
  motionPackId: "premium-motion",
  captionStyleId: "sarion",
  directorModeId: "sarion",
  analyzeJobId: null,
  exportJobId: null,
};

export const useWizardStore = create<WizardState>((set) => ({
  ...DEFAULTS,
  setField: (key, value) => set({ [key]: value } as Partial<WizardState>),
  goTo: (step) => set({ step }),
  next: () => set((s) => ({ step: Math.min(TOTAL_STEPS, s.step + 1) })),
  back: () => set((s) => ({ step: Math.max(1, s.step - 1) })),
  reset: () => set(DEFAULTS),
}));

export const TOTAL_STEPS = 5;
export const STEP_LABELS = ["Basics", "Script & Voice", "Analysis", "Assets", "Export"];
