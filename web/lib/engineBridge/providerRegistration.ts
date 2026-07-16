import type { ProviderDeclaration, Capability } from "@engine/provider-layer/types";
import { registerProvider } from "@engine/provider-layer/ProviderRegistry";
import { AdapterRegistry } from "@engine/model-adapters/AdapterRegistry";
import { generateLocalFallbackAsset } from "./localFallbackProvider";
import type { GenerationRequest } from "@engine/generation-engine/types";

const VIDEO_CAPS: Capability[] = ["text_to_video", "image_to_video"];

/**
 * The studio-wide provider registry — providers are studio configuration, not per-project data,
 * so this is built once from static declarations rather than persisted per project. Two honest
 * "commercial-shaped" `not_configured` stubs per relevant capability (illustrating what a real
 * multi-provider setup would look like) plus the one real `local-fallback` provider. Swapping a
 * stub for a real provider means changing ONE declaration + its executor entry below — no
 * change anywhere else in the pipeline.
 */
export function buildProviderRegistry(): ProviderDeclaration[] {
  let registry: ProviderDeclaration[] = [];

  const stub = (id: string, name: string, caps: Capability[], quality: number, cost: number, latencyMs: number): ProviderDeclaration => ({
    id,
    name,
    capabilities: caps,
    avgLatencyMs: latencyMs,
    qualityScore: quality,
    costPerUnit: cost,
    quota: { dailyLimit: null, monthlyLimit: null },
    health: "unavailable",
    supportedAspectRatios: ["9:16", "16:9", "1:1"],
    durationRange: { minSeconds: 1, maxSeconds: 60 },
    maxResolution: "4K",
    supportedFps: [24, 30, 60],
    apiVersion: "unconfigured",
    isRealExecution: false,
  });

  registry = registerProvider(registry, stub("stub-video-provider-a", "Stub Video Provider A", VIDEO_CAPS, 85, 4.0, 8000));
  registry = registerProvider(registry, stub("stub-video-provider-b", "Stub Video Provider B", VIDEO_CAPS, 70, 1.5, 4000));
  registry = registerProvider(registry, stub("stub-image-provider-a", "Stub Image Provider A", ["image_generation"], 90, 0.3, 2000));
  registry = registerProvider(registry, stub("stub-voice-provider-a", "Stub Voice Provider A", ["voice"], 88, 0.1, 1500));
  registry = registerProvider(registry, stub("stub-music-provider-a", "Stub Music Provider A", ["music"], 75, 0.5, 3000));

  registry = registerProvider(registry, {
    id: "local-fallback",
    name: "Local Deterministic Fallback (not AI)",
    capabilities: ["text_to_video", "image_to_video", "voice", "music"],
    avgLatencyMs: 1500,
    qualityScore: 20, // deliberately low — a real generative provider should always outrank a placeholder when one is available
    costPerUnit: 0,
    quota: { dailyLimit: null, monthlyLimit: null },
    health: "available", // ffmpeg either exists on PATH or the call fails honestly at execution time
    supportedAspectRatios: [],
    durationRange: { minSeconds: 1, maxSeconds: 30 },
    maxResolution: "4K",
    supportedFps: [24, 30, 60],
    apiVersion: "local-1",
    isRealExecution: true,
  });

  return registry;
}

export interface ExecutionOutcome {
  status: "ok" | "not_configured" | "error";
  publicPath: string | null;
  durationSeconds: number | null;
  reason?: string;
}

/**
 * Resolves a provider id to its real execution — the stub ids all route to the existing honest
 * `StubAdapters` (Phase 4), `local-fallback` routes to the real ffmpeg-backed synthesizer above.
 * This is the only place in the codebase that maps a provider id to actual code — the router
 * itself never does.
 */
export async function executeProvider(providerId: string, projectId: string, request: GenerationRequest): Promise<ExecutionOutcome> {
  if (providerId === "local-fallback") {
    try {
      const result = await generateLocalFallbackAsset(projectId, request.id, request.modality, request.durationSeconds, request.seed, request.resolution, request.frameRate);
      return { status: "ok", publicPath: result.publicPath, durationSeconds: result.durationSeconds };
    } catch (err) {
      return { status: "error", publicPath: null, durationSeconds: null, reason: err instanceof Error ? err.message : String(err) };
    }
  }

  // Every stub id shares the same honest not_configured behavior — routed through the real
  // Phase 4 adapters rather than re-implemented here.
  const adapter = AdapterRegistry.textToVideo();
  const adapterResult = await adapter.generateVideo({
    prompt: request.subject,
    negativePrompt: request.negativePrompt,
    durationSeconds: request.durationSeconds,
    aspectRatio: request.aspectRatio,
    resolution: request.resolution,
    fps: request.frameRate,
  });
  return {
    status: adapterResult.status,
    publicPath: adapterResult.data?.publicPath ?? null,
    durationSeconds: adapterResult.data?.durationSeconds ?? null,
    reason: adapterResult.reason,
  };
}
