import {
  stubImageGeneratorAdapter,
  stubImageToVideoAdapter,
  stubTextToVideoAdapter,
  stubVoiceAdapter,
  stubMusicAdapter,
} from "./StubAdapters";
import type { ImageGeneratorAdapter, ImageToVideoAdapter, TextToVideoAdapter, VoiceAdapter, MusicAdapter } from "./types";
import { computeProviderHealth, type ProviderHealth } from "./ProviderHealth";
import type { GenerationHistoryEntry } from "../generation-engine/GenerationHistory";

/**
 * Single lookup point for "the configured adapter for X" — today always returns the stub
 * (see StubAdapters.ts). Swapping in a real provider later means changing the value returned
 * here, not any call site (`ShotDecisionEngine`/`ProductionReviewEngine` never import a
 * concrete adapter directly).
 */
export const AdapterRegistry = {
  imageGenerator(): ImageGeneratorAdapter {
    return stubImageGeneratorAdapter;
  },
  imageToVideo(): ImageToVideoAdapter {
    return stubImageToVideoAdapter;
  },
  textToVideo(): TextToVideoAdapter {
    return stubTextToVideoAdapter;
  },
  voice(): VoiceAdapter {
    return stubVoiceAdapter;
  },
  music(): MusicAdapter {
    return stubMusicAdapter;
  },

  /** Real per-adapter health computed from real recent generation history — see
   * `ProviderHealth.ts`. Callers pass in whatever history they have (typically a project's
   * `generation-history.json`, or a cross-project sample for a studio-wide health view). */
  describeHealth(recentHistory: GenerationHistoryEntry[]): ProviderHealth[] {
    return [
      computeProviderHealth(stubImageGeneratorAdapter.id, recentHistory),
      computeProviderHealth(stubImageToVideoAdapter.id, recentHistory),
      computeProviderHealth(stubTextToVideoAdapter.id, recentHistory),
      computeProviderHealth(stubVoiceAdapter.id, recentHistory),
      computeProviderHealth(stubMusicAdapter.id, recentHistory),
    ];
  },
};
