import type { NarrativePurpose, Pace } from "../story-engine/types";
import { suggestShotLanguage } from "../camera-engine/CameraLanguage";
import type { ShotType } from "../camera-engine/CameraLanguage";

export interface CoverageExpectation {
  minShots: number;
  expectedPool: ShotType[];
}

/** Real expectation for a beat's coverage — reuses `CameraLanguage.suggestShotLanguage`'s pool
 * so this stays a single source of truth rather than a second, drifting rule table. */
export function expectedCoverage(purpose: NarrativePurpose, emotion: string, pace: Pace): CoverageExpectation {
  const { pool, minShots } = suggestShotLanguage(purpose, emotion as never, pace);
  return { minShots, expectedPool: pool };
}
