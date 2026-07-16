import { CAPABILITIES, type Capability, type ProviderDeclaration } from "./types";

export function isValidCapability(value: unknown): value is Capability {
  return typeof value === "string" && (CAPABILITIES as string[]).includes(value);
}

export function hasCapability(provider: ProviderDeclaration, capability: Capability): boolean {
  return provider.capabilities.includes(capability);
}

/** Real support check against a provider's declared technical limits — no hardcoded
 * per-provider assumptions anywhere else in the codebase; this is the single place that
 * reads `supportedAspectRatios`/`durationRange`/`supportedFps`. */
export function supportsRequest(
  provider: ProviderDeclaration,
  request: { aspectRatio: string; durationSeconds: number; fps: number }
): boolean {
  const aspectOk = provider.supportedAspectRatios.length === 0 || provider.supportedAspectRatios.includes(request.aspectRatio);
  const durationOk = request.durationSeconds >= provider.durationRange.minSeconds && request.durationSeconds <= provider.durationRange.maxSeconds;
  const fpsOk = provider.supportedFps.length === 0 || provider.supportedFps.includes(request.fps);
  return aspectOk && durationOk && fpsOk;
}
