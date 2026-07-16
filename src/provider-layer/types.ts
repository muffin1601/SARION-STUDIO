export type Capability =
  | "image_generation"
  | "text_to_video"
  | "image_to_video"
  | "voice"
  | "music"
  | "sfx"
  | "upscaling"
  | "inpainting"
  | "outpainting"
  | "background_removal"
  | "lip_sync"
  | "frame_interpolation"
  | "video_enhancement";

export const CAPABILITIES: Capability[] = [
  "image_generation", "text_to_video", "image_to_video", "voice", "music", "sfx",
  "upscaling", "inpainting", "outpainting", "background_removal", "lip_sync",
  "frame_interpolation", "video_enhancement",
];

export type ProviderHealthStatus = "available" | "unavailable" | "slow" | "quota_exceeded" | "auth_failed" | "rate_limited";

export interface ProviderQuota {
  dailyLimit: number | null; // null = unlimited/unknown
  monthlyLimit: number | null;
}

/**
 * Pure metadata only — no execution function lives here. What a provider id can actually DO is
 * resolved separately (see `web/lib/engineBridge/providerRegistration.ts`'s executor map),
 * keeping this module fs/network-free like every other engine in `src/`.
 */
export interface ProviderDeclaration {
  id: string;
  name: string;
  capabilities: Capability[];
  avgLatencyMs: number;
  qualityScore: number; // 0-100, declared baseline — real observed quality comes from ProviderBenchmark
  costPerUnit: number; // studio-defined currency unit per generation
  quota: ProviderQuota;
  health: ProviderHealthStatus;
  supportedAspectRatios: string[];
  durationRange: { minSeconds: number; maxSeconds: number };
  maxResolution: string;
  supportedFps: number[];
  apiVersion: string;
  /** Explicit, honest flag — true only for the one real local fallback provider. Every
   * "commercial-shaped" entry is a documented stub and must have this false. */
  isRealExecution: boolean;
}

export type RoutingMode = "highest_quality" | "balanced" | "lowest_cost" | "fastest" | "offline_only";

/** The PRD's exact unified schema — every generated asset, from any provider, returns this
 * shape. No provider-specific response structure ever leaves the provider-layer. */
export interface UnifiedAsset {
  assetId: string;
  provider: string;
  model: string;
  prompt: string;
  seed: number;
  resolution: string;
  durationSeconds: number;
  fps: number;
  qualityScore: number | null; // null until AI Critic v2 has scored it
  cost: number;
  generationTimeMs: number;
  metadata: Record<string, unknown>;
  storageLocation: string | null; // real publicPath once generated, null on failure
}

export interface RoutingContext {
  capability: Capability;
  mode: RoutingMode;
  aspectRatio: string;
  resolution: string;
  durationSeconds: number;
  fps: number;
  userPreferredProviderId?: string;
}

export interface RoutingCandidate {
  provider: ProviderDeclaration;
  score: number;
  reasons: string[];
}

export interface RoutingDecision {
  chosen: ProviderDeclaration | null;
  candidates: RoutingCandidate[]; // ranked, best first
  fallbackOrder: string[]; // provider ids, in the order fallback would try them
}
