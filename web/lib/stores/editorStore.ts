import { create } from "zustand";
import type { ProjectConfig } from "@engine/types";

const MAX_HISTORY = 50;

export interface EditorState {
  projectId: string | null;
  config: ProjectConfig | null;

  selectedSceneId: string | null;
  selectedLayerId: string | null;
  currentFrame: number;
  timelineZoom: number; // pixels per frame
  isPlaying: boolean;
  commandPaletteOpen: boolean;
  /** Set by "Send to Copilot" on a Producer finding — CopilotPanel consumes and clears this
   * on mount/change so a finding becomes a real Copilot prompt with one click, instead of the
   * creator re-describing the same problem by hand in a second chat. Ephemeral, not persisted. */
  pendingCopilotPrompt: string | null;
  /** Off by default: the primary experience is the AI-driven Director Screen + Scene
   * Blocks. Switching this on reveals the full 14-tab Inspector and multi-track Timeline
   * for power users — ephemeral UI state, not persisted, same category as timelineZoom. */
  advancedMode: boolean;

  past: ProjectConfig[];
  future: ProjectConfig[];

  /** Loads a fresh config (e.g. on initial fetch) — does not affect undo history. */
  hydrate: (projectId: string, config: ProjectConfig) => void;
  /** Applies a new config as a user edit — pushes the previous config onto the undo stack. */
  applyConfig: (config: ProjectConfig) => void;
  undo: () => ProjectConfig | null;
  redo: () => ProjectConfig | null;

  selectScene: (id: string | null) => void;
  selectLayer: (id: string | null) => void;
  setCurrentFrame: (frame: number) => void;
  setTimelineZoom: (zoom: number) => void;
  setIsPlaying: (playing: boolean) => void;
  toggleCommandPalette: (open?: boolean) => void;
  setPendingCopilotPrompt: (prompt: string | null) => void;
  toggleAdvancedMode: (on?: boolean) => void;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  projectId: null,
  config: null,

  selectedSceneId: null,
  selectedLayerId: null,
  currentFrame: 0,
  timelineZoom: 4,
  isPlaying: false,
  commandPaletteOpen: false,
  pendingCopilotPrompt: null,
  advancedMode: false,

  past: [],
  future: [],

  hydrate: (projectId, config) => set({ projectId, config, past: [], future: [], selectedSceneId: null, selectedLayerId: null }),

  applyConfig: (config) =>
    set((s) => ({
      config,
      past: s.config ? [...s.past.slice(-(MAX_HISTORY - 1)), s.config] : s.past,
      future: [],
    })),

  undo: () => {
    const { past, config, future } = get();
    if (past.length === 0 || !config) return null;
    const previous = past[past.length - 1];
    set({ config: previous, past: past.slice(0, -1), future: [config, ...future].slice(0, MAX_HISTORY) });
    return previous;
  },

  redo: () => {
    const { future, config, past } = get();
    if (future.length === 0 || !config) return null;
    const next = future[0];
    set({ config: next, future: future.slice(1), past: [...past, config].slice(-MAX_HISTORY) });
    return next;
  },

  selectScene: (id) => set({ selectedSceneId: id, selectedLayerId: null }),
  selectLayer: (id) => set({ selectedLayerId: id }),
  setCurrentFrame: (frame) => set({ currentFrame: Math.max(0, Math.round(frame)) }),
  setTimelineZoom: (zoom) => set({ timelineZoom: Math.min(24, Math.max(1, zoom)) }),
  setIsPlaying: (playing) => set({ isPlaying: playing }),
  toggleCommandPalette: (open) => set((s) => ({ commandPaletteOpen: open ?? !s.commandPaletteOpen })),
  setPendingCopilotPrompt: (prompt) => set({ pendingCopilotPrompt: prompt }),
  toggleAdvancedMode: (on) => set((s) => ({ advancedMode: on ?? !s.advancedMode })),
}));
