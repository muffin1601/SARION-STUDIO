import type { Emotion, Pace } from "./types";

// Reuses the transition-shaped ids already defined in presets/animationPresets.json
// (Phase 1) — TransitionPlanner picks WHICH one, it doesn't define new ones,
// since TransitionOverlay.tsx already knows how to render exactly these three.
const HIGH_ENERGY_EMOTIONS = new Set<Emotion>(["excitement", "urgency", "surprise", "fear"]);

/**
 * Picks a scene-transition preset id for the boundary INTO a beat, based on
 * the emotional delta from the previous beat and the new beat's pace —
 * a big emotional swing (calm explanation -> shocked reveal) gets a flash;
 * a fast beat gets a swipe; everything else gets the calmer mask reveal.
 */
export function planTransition(
  prevEmotion: Emotion | undefined,
  nextEmotion: Emotion,
  nextPace: Pace
): string {
  const emotionalSwing = prevEmotion !== undefined && prevEmotion !== nextEmotion && HIGH_ENERGY_EMOTIONS.has(nextEmotion);

  if (emotionalSwing) return "flashWhite";
  if (nextPace === "fast") return "swipeLeft";
  return "maskReveal";
}
