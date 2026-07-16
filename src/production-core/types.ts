/** Shared production language every wrapped pipeline entry point speaks — additive: existing
 * engines keep their own real return shapes internally, this is the common envelope the
 * `withProductionTracking` wrapper (web/lib/engineBridge/productionCore.ts) produces around
 * them, not a replacement for any engine's internals. */

export type ProductionEventName =
  | "ScriptSaved" // relabeled from the PRD's "ScriptGenerated" — script entry is real plain-text storage, not AI generation
  | "StoryboardReady"
  | "ShotPlanned"
  | "AssetGenerated"
  | "AssetReused"
  | "CompositionReady"
  | "RenderStarted"
  | "RenderCompleted"
  | "RenderFailed"
  | "QualityReviewCompleted";

export interface ProductionEvent {
  name: ProductionEventName;
  projectId: string;
  stageName: string;
  sourceEngine: string;
  timestamp: string;
  data?: Record<string, unknown>;
}

export type LogLevel = "debug" | "info" | "warn" | "error";

export interface ProductionLogEntry {
  timestamp: string;
  projectId: string;
  stage: string;
  sourceEngine: string;
  level: LogLevel;
  message: string;
  durationMs?: number;
  warnings?: string[];
  errors?: string[];
  retryCount?: number;
  providerUsed?: string;
  cacheHit?: boolean;
  memoryUsageMb?: number;
}

/** Structural mirror of `web/lib/engineBridge/types.ts`'s real `Job`/`JobStage` — duplicated by
 * shape, not imported, so `src/` never depends on `web/` (the dependency only ever runs the
 * other way, via the `@engine` alias). Any real `Job` object already satisfies this. */
export interface JobStageLike {
  name: string;
  status: "queued" | "running" | "completed" | "failed";
  message?: string;
  progress?: number;
}
export interface JobLike {
  id: string;
  stages: JobStageLike[];
  status: "queued" | "running" | "completed" | "failed";
  startedAt: string;
  completedAt?: string;
}

export interface ProductionTimelineEntry {
  timestamp: string;
  stage: string;
  status: "queued" | "running" | "completed" | "failed";
  message?: string;
  durationMs?: number;
}

export interface ProductionMetrics {
  planningTimeMs: number;
  generationTimeMs: number;
  compositionTimeMs: number;
  renderTimeMs: number;
  cacheHitRate: number; // 0-1
  reuseRate: number; // 0-1
  generationSuccessRate: number; // 0-1
  retryRate: number; // 0-1
  assetCount: number;
  shotCount: number;
  renderFps: number | null; // null when no real render has run yet — never fabricated
  memoryUsageMb: number | null;
  cpuUsagePercent: number | null;
}

export type ProductionErrorSeverity = "low" | "medium" | "high" | "critical";

export interface ProductionResult<T> {
  success: boolean;
  warnings: string[];
  errors: string[];
  metrics: Partial<ProductionMetrics>;
  artifacts: T | null;
  events: ProductionEvent[];
  durationMs: number;
}

/** Real, immutable per-run context assembled from real per-project data — never invented
 * defaults for fields the project doesn't actually have set yet (e.g. `characters` is simply
 * empty if Visual Memory has none, not populated with placeholders). */
export interface ProductionContext {
  project: { id: string; name: string; format: string; aspectRatio: string; fps: number; themeId: string };
  brand: { primaryColor: string; accentColor: string; fontHeading: string; fontBody: string };
  style: { directorModeId: string | null; brandStyleDescriptor: string };
  characterIds: string[];
  locationIds: string[];
  cameraStyle: string | null;
  lightingStyle: string | null;
  generationSettings: { maxRetries: number; scoreThreshold: number };
  goals: string[];
  createdAt: string;
}
