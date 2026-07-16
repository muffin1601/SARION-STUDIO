import type { Shot } from "../shot-planner/types";
import { lensFor } from "../camera-engine/LensEngine";

/**
 * QA/reconciliation pass over `ShotPlanner`'s Gemini-authored shots: if the model picked a lens
 * that doesn't match the mechanical shotType→lens mapping (`LensEngine.lensFor`), the
 * Cinematographer corrects it — camera-lens pairing is a technical fact, not a place to trust
 * a language model's guess over the deterministic table built for exactly this.
 */
export function reconcileLens(shot: Shot): Shot {
  const correct = lensFor(shot.shotType);
  if (shot.lensMm === correct.mm) return shot;
  return { ...shot, lensMm: correct.mm };
}

export function reconcileShotList(shots: Shot[]): Shot[] {
  return shots.map(reconcileLens);
}
