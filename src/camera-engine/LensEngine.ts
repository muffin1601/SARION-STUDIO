import type { ShotType } from "./CameraLanguage";

export type LensMm = 18 | 24 | 35 | 50 | 85 | 135;
export const LENS_OPTIONS: LensMm[] = [18, 24, 35, 50, 85, 135];

export interface LensChoice {
  mm: LensMm;
  depthOfField: "deep" | "medium" | "shallow";
  note: string;
}

/** Which lens a cinematographer would reach for a given shot type — mechanical mapping,
 * not a creative decision (that's `Cinematographer.ts`'s job, this is just its lookup table). */
const SHOT_TO_LENS: Record<ShotType, LensChoice> = {
  extreme_wide: { mm: 18, depthOfField: "deep", note: "establishing, environment-scale" },
  wide: { mm: 24, depthOfField: "deep", note: "establishing, full subject in context" },
  drone: { mm: 24, depthOfField: "deep", note: "aerial establishing" },
  top_down: { mm: 24, depthOfField: "deep", note: "overhead flat-lay" },
  medium: { mm: 35, depthOfField: "medium", note: "conversational, natural perspective" },
  over_shoulder: { mm: 35, depthOfField: "medium", note: "conversational, subject + context" },
  tracking: { mm: 35, depthOfField: "medium", note: "follows subject motion" },
  pan: { mm: 35, depthOfField: "medium", note: "reveals across the frame" },
  dolly: { mm: 50, depthOfField: "medium", note: "natural, unexaggerated perspective" },
  push: { mm: 50, depthOfField: "medium", note: "natural push-in" },
  pull: { mm: 50, depthOfField: "medium", note: "natural pull-out" },
  crane: { mm: 50, depthOfField: "medium", note: "elevated reveal" },
  tilt: { mm: 50, depthOfField: "medium", note: "vertical reveal" },
  handheld: { mm: 35, depthOfField: "medium", note: "documentary, kinetic" },
  steadicam: { mm: 35, depthOfField: "medium", note: "smooth follow" },
  dutch_angle: { mm: 35, depthOfField: "medium", note: "tension, disorientation" },
  pov: { mm: 24, depthOfField: "medium", note: "first-person immersion" },
  orbit: { mm: 50, depthOfField: "medium", note: "product-reveal orbit" },
  close_up: { mm: 85, depthOfField: "shallow", note: "emotional emphasis, subject isolation" },
  macro: { mm: 135, depthOfField: "shallow", note: "extreme detail, texture" },
};

export function lensFor(shotType: ShotType): LensChoice {
  return SHOT_TO_LENS[shotType] ?? SHOT_TO_LENS.medium;
}

/** A few named archetypes the PRD calls out explicitly, kept as a documented example of the
 * mapping above rather than a separate rule system. */
export const LENS_ARCHETYPES: Record<string, LensChoice> = {
  interview: { mm: 85, depthOfField: "shallow", note: "luxury interview look" },
  product_hero: { mm: 85, depthOfField: "shallow", note: "isolates the product from background" },
  establishing: { mm: 24, depthOfField: "deep", note: "environment-scale context" },
};
