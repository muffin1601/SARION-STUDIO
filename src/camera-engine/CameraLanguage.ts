/**
 * Shot-LANGUAGE rules — which move/framing a cinematographer would reach for, not the
 * per-frame keyframes. Distinct from `motion-engine/CameraEngine.ts` (which evaluates a
 * chosen move into actual CSS transforms per frame) — that file is untouched by Phase 3.
 */
import type { NarrativePurpose, Emotion, Pace } from "../story-engine/types";

export type ShotType =
  | "wide"
  | "extreme_wide"
  | "medium"
  | "close_up"
  | "macro"
  | "drone"
  | "pov"
  | "tracking"
  | "over_shoulder"
  | "dutch_angle"
  | "top_down"
  | "orbit"
  | "dolly"
  | "push"
  | "pull"
  | "crane"
  | "tilt"
  | "pan"
  | "handheld"
  | "steadicam";

export const SHOT_TYPES: ShotType[] = [
  "wide", "extreme_wide", "medium", "close_up", "macro", "drone", "pov", "tracking",
  "over_shoulder", "dutch_angle", "top_down", "orbit", "dolly", "push", "pull", "crane",
  "tilt", "pan", "handheld", "steadicam",
];

/** Preferred shot pool per beat purpose — the raw material `ShotPlanner` picks from and
 * validates Gemini's output against (any shot type outside the beat's pool, or outside
 * SHOT_TYPES entirely, is rejected/clamped, never trusted blindly). */
const PURPOSE_POOL: Record<NarrativePurpose, ShotType[]> = {
  hook: ["push", "close_up", "dutch_angle", "handheld", "extreme_wide"],
  problem: ["medium", "close_up", "handheld", "tracking"],
  why: ["medium", "wide", "pan", "over_shoulder"],
  proof: ["close_up", "macro", "push", "top_down"],
  demo: ["medium", "close_up", "over_shoulder", "tracking", "pov"],
  comparison: ["wide", "medium", "pan", "dolly"],
  result: ["wide", "crane", "orbit", "pull"],
  cta: ["push", "close_up", "steadicam"],
};

const EMOTION_BONUS: Partial<Record<Emotion, ShotType[]>> = {
  excitement: ["handheld", "push", "dutch_angle"],
  urgency: ["handheld", "push"],
  authority: ["wide", "crane", "orbit"],
  trust: ["medium", "steadicam"],
  surprise: ["dutch_angle", "push"],
};

const PACE_MIN_SHOTS: Record<Pace, number> = { fast: 3, medium: 2, slow: 1 };

/** Suggests a beat's real shot pool — purpose baseline plus an emotion-driven bonus move,
 * deduped, and the minimum expected shot count for its pace (a fast beat should cut more). */
export function suggestShotLanguage(purpose: NarrativePurpose, emotion: Emotion, pace: Pace): { pool: ShotType[]; minShots: number } {
  const base = PURPOSE_POOL[purpose] ?? ["medium"];
  const bonus = EMOTION_BONUS[emotion] ?? [];
  const pool = [...new Set([...base, ...bonus])];
  return { pool, minShots: PACE_MIN_SHOTS[pace] };
}

export function isValidShotType(value: unknown): value is ShotType {
  return typeof value === "string" && (SHOT_TYPES as string[]).includes(value);
}
