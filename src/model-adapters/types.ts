/**
 * Adapter interfaces the Director AI would call through to actually generate media — but this
 * repo has NO real image/video/voice/music provider wired anywhere (confirmed by exhaustive
 * grep during Phase 3 planning). These interfaces exist so the business logic (ShotDecisionEngine,
 * ProductionReviewEngine) can be written against a stable contract now, and a real provider
 * (Runway, ElevenLabs, etc.) can be dropped in later via `AdapterRegistry.ts` without touching
 * any caller. Every implementation shipped in THIS phase is `StubAdapters.ts` — honest, typed
 * "not configured" responses, never a faked success.
 */

export type AdapterStatus = "ok" | "not_configured" | "error";

export interface AdapterResult<T> {
  status: AdapterStatus;
  data: T | null;
  reason?: string;
}

export interface ImageGenerationRequest {
  prompt: string;
  negativePrompt?: string;
  aspectRatio: string;
  resolution: string;
}
export interface ImageGenerationResult {
  publicPath: string;
}
export interface ImageGeneratorAdapter {
  id: string;
  generateImage(req: ImageGenerationRequest): Promise<AdapterResult<ImageGenerationResult>>;
}

export interface ImageToVideoRequest {
  sourceImagePath: string;
  prompt: string;
  durationSeconds: number;
  cameraPath?: string;
}
export interface VideoGenerationResult {
  publicPath: string;
  durationSeconds: number;
}
export interface ImageToVideoAdapter {
  id: string;
  animateImage(req: ImageToVideoRequest): Promise<AdapterResult<VideoGenerationResult>>;
}

export interface TextToVideoRequest {
  prompt: string;
  negativePrompt?: string;
  durationSeconds: number;
  aspectRatio: string;
  resolution: string;
  fps: number;
}
export interface TextToVideoAdapter {
  id: string;
  generateVideo(req: TextToVideoRequest): Promise<AdapterResult<VideoGenerationResult>>;
}

export interface VoiceRequest {
  text: string;
  voiceStyle: string;
  accent: string;
}
export interface VoiceResult {
  publicPath: string;
  durationSeconds: number;
}
export interface VoiceAdapter {
  id: string;
  synthesizeVoice(req: VoiceRequest): Promise<AdapterResult<VoiceResult>>;
}

export interface MusicRequest {
  mood: string;
  durationSeconds: number;
}
export interface MusicResult {
  publicPath: string;
  durationSeconds: number;
}
export interface MusicAdapter {
  id: string;
  generateMusic(req: MusicRequest): Promise<AdapterResult<MusicResult>>;
}
