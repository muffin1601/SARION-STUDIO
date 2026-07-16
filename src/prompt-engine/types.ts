export interface ShotPrompt {
  shotId: string;
  subject: string;
  environment: string;
  props: string[];
  lighting: string;
  lens: string;
  composition: string;
  movement: string;
  emotion: string;
  style: string;
  cameraPath: string;
  colorPalette: string[];
  durationSeconds: number;
  aspectRatio: string;
  frameRate: number;
  resolution: string;
  negativePrompts: string[];
}
