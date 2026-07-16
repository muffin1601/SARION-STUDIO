export type GenerationModality = "image" | "image_to_video" | "text_to_video" | "voice" | "music";

/** The PRD's exact structured request schema — no free-form prompts internally, everything a
 * `PromptCompiler` needs is a typed field here, sourced from real upstream data (a shot's own
 * `ShotPrompt`, never invented). */
export interface GenerationRequest {
  id: string;
  shotId: string;
  modality: GenerationModality;
  subject: string;
  characterIds: string[];
  environmentId: string | null;
  props: string[];
  lighting: string;
  lens: string;
  composition: string;
  movement: string;
  durationSeconds: number;
  emotion: string;
  visualStyle: string;
  aspectRatio: string;
  resolution: string;
  frameRate: number;
  negativePrompt: string;
  brandStyle: string;
  seed: number;
  priority: "low" | "normal" | "high";
}

export type GenerationJobStatus = "queued" | "running" | "succeeded" | "failed" | "cancelled" | "retrying";

export interface GenerationQueueItem {
  id: string;
  request: GenerationRequest;
  status: GenerationJobStatus;
  attempt: number;
  estimatedSeconds: number;
  progress: number; // 0-1
  createdAt: string;
  updatedAt: string;
  approved?: boolean;
  pinned?: boolean;
}

export interface GenerationResult {
  requestId: string;
  shotId: string;
  status: "ok" | "not_configured" | "error";
  publicPath: string | null;
  provider: string;
  reason?: string;
  fromCache: boolean;
  createdAt: string;
}
