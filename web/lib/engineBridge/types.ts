export type VideoFormat = "short" | "long";
export type AspectRatio = "9:16" | "16:9" | "1:1";
export type Resolution = "1080p" | "1440p" | "4K";
export type FrameRate = 24 | 30 | 60;
export type Platform = "shorts" | "tiktok" | "instagram" | "long";

export interface WizardAnswers {
  projectId: string;
  projectName: string;
  format: VideoFormat;
  aspectRatio: AspectRatio;
  resolution: Resolution;
  fps: FrameRate;
  platform: Platform;
  themeId: string;
  motionPackId: string;
  captionStyleId: string;
  directorModeId?: string;
  voiceoverFile?: string; // relative to public/, set once voice is uploaded
  createdAt: string;
  updatedAt: string;
}

export interface ProjectSummary {
  id: string;
  name: string;
  updatedAt: string;
  createdAt: string;
  format: VideoFormat;
  platform: Platform;
  themeId: string;
  hasScript: boolean;
  hasVoice: boolean;
  hasTranscript: boolean;
  hasStory: boolean;
  hasDirection: boolean;
  hasConfig: boolean;
  renderCount: number;
  latestQualityScore?: number;
  thumbnailText?: string;
}

export interface RenderRecord {
  id: string;
  projectId: string;
  projectName: string;
  createdAt: string;
  durationSeconds: number;
  resolution: Resolution;
  fps: FrameRate;
  fileSizeBytes: number;
  exportTimeMs: number;
  qualityScore?: number;
  filePath: string; // absolute path on disk
}

export type JobStageStatus = "queued" | "running" | "completed" | "failed";

export interface JobStage {
  name: string;
  status: JobStageStatus;
  message?: string;
  progress?: number; // 0-1, for stages that report fine-grained progress (e.g. render)
}

export interface Job {
  id: string;
  projectId: string;
  type: "analyze" | "export" | "generation";
  stages: JobStage[];
  status: JobStageStatus;
  startedAt: string;
  completedAt?: string;
  error?: string;
  result?: unknown;
}
