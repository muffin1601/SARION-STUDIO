import type { SceneRole } from "@engine/types";

export const ROLE_COLOR: Record<SceneRole, string> = {
  hook: "bg-danger/70 border-danger",
  problem: "bg-amber-500/70 border-amber-400",
  explanation: "bg-primary/60 border-primary",
  demo: "bg-primary/70 border-primary",
  comparison: "bg-purple-500/70 border-purple-400",
  proof: "bg-accent/70 border-accent",
  cta: "bg-success/70 border-success",
};

export const MIN_PX_PER_FRAME = 1;
export const MAX_PX_PER_FRAME = 24;
export const RULER_HEIGHT = 24;
export const TRACK_HEIGHT = 56;
