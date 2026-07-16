import directorModesJson from "./presets/directorModes.json";
import type { DirectorModeId, VideoGoal } from "./types";

export interface DirectorModeProfile {
  id: DirectorModeId;
  name: string;
  camera: { preferredMoves: string[]; speedBias: "slow" | "medium" | "fast"; allowShake: boolean; focusDiscipline: "always-sharp" | "rack-focus" | "shallow-dof" };
  typography: { weight: "regular" | "bold" | "black"; caseStyle: "upper" | "sentence" | "title"; emphasisStyle: "glow" | "underline" | "colorBlock" | "scale"; maxWordsOnScreen: number };
  pacing: { cutDurationFrames: number; sceneDensity: "sparse" | "balanced" | "dense" };
  transitionId: string;
  audio: { baseEnergy: number; impactStyle: "subtle" | "punchy" };
}

const MODES = directorModesJson as DirectorModeProfile[];

// theme id -> best-fit director mode, when the caller doesn't pin one explicitly
const THEME_TO_MODE: Record<string, DirectorModeId> = {
  apple: "apple",
  sarion: "sarion",
  cyberpunk: "sarion",
  "modern-tech": "futurepedia",
  minimal: "minimal",
  luxury: "luxury",
};

const GOAL_TO_MODE: Record<VideoGoal, DirectorModeId> = {
  awareness: "mrwhosetheboss",
  retention: "sarion",
  conversion: "business",
  education: "aliabdaal",
  entertainment: "futurepedia",
};

export function getDirectorMode(id: DirectorModeId): DirectorModeProfile {
  return MODES.find((m) => m.id === id) ?? MODES.find((m) => m.id === "sarion")!;
}

/**
 * The Creative Director's first decision: WHICH directorial voice this video
 * speaks in. If the caller pins `directorModeId` explicitly, that wins.
 * Otherwise, theme takes priority (a video already committed to the `apple`
 * theme should direct like Apple), falling back to the video's stated goal.
 */
export function inferDirectorMode(themeId: string, goal: VideoGoal, explicit?: DirectorModeId): DirectorModeProfile {
  if (explicit) return getDirectorMode(explicit);
  const byTheme = THEME_TO_MODE[themeId];
  if (byTheme) return getDirectorMode(byTheme);
  return getDirectorMode(GOAL_TO_MODE[goal]);
}

export function listDirectorModes(): DirectorModeProfile[] {
  return MODES;
}
