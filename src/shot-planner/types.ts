import type { ShotType } from "../camera-engine/CameraLanguage";
import type { LensMm } from "../camera-engine/LensEngine";

export interface Shot {
  id: string;
  beatId: string;
  order: number;
  shotType: ShotType;
  lensMm: LensMm;
  movement: string;
  durationSeconds: number;
  emotion: string;
  composition: string;
  /** Names as authored (resolved to Visual Memory ids later, never invented ids here). */
  characterNames: string[];
  environmentName: string | null;
  propNames: string[];
}

export interface ShotList {
  beatId: string;
  shots: Shot[];
}
