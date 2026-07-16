import type { Act } from "../story-engine/types";
import type { DirectorModeId } from "../director/types";

export type ColorPhase = "dark" | "bright" | "warm" | "cool" | "desaturated" | "neon" | "monochrome";

export interface ColorScriptEntry {
  actId: string;
  actName: Act["name"];
  phase: ColorPhase;
  paletteHex: string[];
}

export interface ColorScript {
  entries: ColorScriptEntry[];
}

/** Default arc per director mode — dark→bright→warm is the PRD's own example; other modes get
 * a mode-appropriate arc rather than reusing the same three phases for every style. */
const MODE_ARC: Record<DirectorModeId, ColorPhase[]> = {
  sarion: ["dark", "bright", "warm"],
  apple: ["desaturated", "bright", "bright"],
  luxury: ["dark", "warm", "warm"],
  business: ["cool", "bright", "warm"],
  minimal: ["desaturated", "desaturated", "bright"],
  mrwhosetheboss: ["dark", "neon", "bright"],
  futurepedia: ["cool", "neon", "bright"],
  aliabdaal: ["bright", "bright", "warm"],
};

const PHASE_PALETTE: Record<ColorPhase, string[]> = {
  dark: ["#0b0f1a", "#1a2332", "#3EA6FF"],
  bright: ["#ffffff", "#f4f6fb", "#3EA6FF"],
  warm: ["#2a1a10", "#ff9d4d", "#ffd166"],
  cool: ["#0a1a2a", "#1e3a5f", "#4fc3f7"],
  desaturated: ["#e8e8e8", "#a8a8a8", "#3a3a3a"],
  neon: ["#0a0014", "#ff00e5", "#00e5ff"],
  monochrome: ["#000000", "#808080", "#ffffff"],
};

/** Maps a project's real acts (setup/confrontation/resolution — already computed by the Story
 * Engine, never invented here) to a color arc for the given director mode. */
export function buildColorScript(acts: Act[], mode: DirectorModeId): ColorScript {
  const arc = MODE_ARC[mode] ?? MODE_ARC.sarion;
  const entries = acts.map((act, i) => {
    const phase = arc[Math.min(i, arc.length - 1)];
    return { actId: act.id, actName: act.name, phase, paletteHex: PHASE_PALETTE[phase] };
  });
  return { entries };
}

export function phaseForBeatTime(script: ColorScript, acts: Act[], beatStart: number): ColorPhase {
  const act = acts.find((a) => beatStart >= a.start && beatStart < a.end) ?? acts[acts.length - 1];
  const entry = script.entries.find((e) => e.actId === act?.id);
  return entry?.phase ?? "bright";
}
