import type { CopilotActionType } from "./types";

/**
 * Single source of truth for what Gemini is allowed to touch. Every patch key listed here
 * matches, field-for-field, the `Pick<...>` types already exposed to the human Inspector
 * (Phase 3) — `web/lib/engineBridge/buildConfig.ts`'s `updateScene`/`updateLayer`/
 * `updateCaptionStyleOverride`/`updateAudioSettings` signatures. Gemini gets no field the
 * Inspector doesn't already expose to a human; ResponseValidator strips anything else.
 */
export const ACTION_REGISTRY: Record<
  CopilotActionType,
  { requiresSceneId: boolean; requiresLayerId: boolean; patchKeys: string[] | null }
> = {
  updateScene: {
    requiresSceneId: true,
    requiresLayerId: false,
    patchKeys: ["durationFrames", "headline", "subtitle", "role", "transitionInPresetId", "motionDirective", "effects", "visible", "locked", "notes"],
  },
  updateLayer: {
    requiresSceneId: true,
    requiresLayerId: true,
    patchKeys: ["transform", "animation", "delayFrames", "respectSafeArea", "emphasis", "props"],
  },
  reorderScenes: { requiresSceneId: false, requiresLayerId: false, patchKeys: null },
  splitScene: { requiresSceneId: true, requiresLayerId: false, patchKeys: null },
  deleteScene: { requiresSceneId: true, requiresLayerId: false, patchKeys: null },
  updateCaptionStyleOverride: {
    requiresSceneId: false,
    requiresLayerId: false,
    patchKeys: [
      "fontSize", "fontWeight", "fontFamily", "normalColor", "emphasisColor", "emphasisAnimation", "position", "wordsPerLine",
      "lineHeight", "letterSpacing", "align", "gradient", "strokeColor", "strokeWidth", "shadow", "autoWrap",
    ],
  },
  updateAudioSettings: {
    requiresSceneId: false,
    requiresLayerId: false,
    patchKeys: ["musicDucking", "sfxCuePatch"],
  },
  duplicateScene: { requiresSceneId: true, requiresLayerId: false, patchKeys: null },
};

export const ACTION_TYPES = Object.keys(ACTION_REGISTRY) as CopilotActionType[];

export function isKnownActionType(type: string): type is CopilotActionType {
  return Object.prototype.hasOwnProperty.call(ACTION_REGISTRY, type);
}
