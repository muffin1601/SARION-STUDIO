import type { ChecklistCategory } from "../asset-engine/AssetChecklist";
import type { LayerType } from "../types";

export type CompositionZone =
  | "background"
  | "overlay"
  | "particles"
  | "midground"
  | "ui"
  | "chart"
  | "icon"
  | "lowerThird"
  | "cta"
  | "branding";

export interface CategoryRule {
  zone: CompositionZone;
  layerType: LayerType;
  /** How much of the frame this item's LayoutPlanner box should target. */
  sizing: "full" | "card" | "badge" | "strip";
  defaultAnimation: { enter: string; exit: string };
  /** Set for audio-only categories — never becomes a visual Layer. */
  isAudio?: "sfx" | "music";
}

/**
 * The single data-driven table every checklist category maps through — this is what lets the
 * renderer stay category-agnostic (per the PRD's "avoid special-case logic" requirement).
 * Adding a 21st category later means adding one row here, not a new component/switch-case.
 */
export const CATEGORY_RULES: Record<ChecklistCategory, CategoryRule> = {
  background_video: { zone: "background", layerType: "media", sizing: "full", defaultAnimation: { enter: "breathe", exit: "fadeIn" } },
  stock_footage: { zone: "background", layerType: "media", sizing: "full", defaultAnimation: { enter: "breathe", exit: "fadeIn" } },
  broll: { zone: "midground", layerType: "media", sizing: "card", defaultAnimation: { enter: "slideUp", exit: "fadeIn" } },
  image: { zone: "midground", layerType: "media", sizing: "card", defaultAnimation: { enter: "pop", exit: "fadeIn" } },
  screenshot: { zone: "midground", layerType: "media", sizing: "card", defaultAnimation: { enter: "slideUp", exit: "fadeIn" } },
  character: { zone: "midground", layerType: "media", sizing: "card", defaultAnimation: { enter: "fadeIn", exit: "fadeIn" } },
  ui_element: { zone: "ui", layerType: "media", sizing: "card", defaultAnimation: { enter: "pop", exit: "fadeIn" } },
  overlay: { zone: "overlay", layerType: "media", sizing: "full", defaultAnimation: { enter: "fadeIn", exit: "fadeIn" } },
  mask: { zone: "overlay", layerType: "media", sizing: "full", defaultAnimation: { enter: "fadeIn", exit: "fadeIn" } },
  transition: { zone: "overlay", layerType: "media", sizing: "full", defaultAnimation: { enter: "fadeIn", exit: "fadeIn" } },
  animation: { zone: "particles", layerType: "particles", sizing: "full", defaultAnimation: { enter: "fadeIn", exit: "fadeIn" } },
  motion_graphic: { zone: "particles", layerType: "particles", sizing: "full", defaultAnimation: { enter: "fadeIn", exit: "fadeIn" } },
  // Note: checklist logo/icon/chart items carry a real uploaded FILE (uploadedAssetRef), unlike
  // Phase 1's beat.suggestedAssets (brand NAMES resolved against the shared asset library via
  // resolveSceneAssets/logoBadge/iconCascade/chart props.brand). The two are separate
  // mechanisms — a checklist-sourced logo is composited as a generic `media` image layer, not
  // routed through AssetEngine brand resolution. Phase 1's suggestedAssets pipeline is
  // untouched (still produces real logoBadge/iconCascade/chart layers exactly as before).
  logo: { zone: "branding", layerType: "media", sizing: "badge", defaultAnimation: { enter: "scaleGlowPop", exit: "fadeIn" } },
  icon: { zone: "icon", layerType: "media", sizing: "badge", defaultAnimation: { enter: "pop", exit: "fadeIn" } },
  chart: { zone: "chart", layerType: "media", sizing: "card", defaultAnimation: { enter: "slideUp", exit: "fadeIn" } },
  lower_third: { zone: "lowerThird", layerType: "media", sizing: "strip", defaultAnimation: { enter: "slideUp", exit: "fadeIn" } },
  cta: { zone: "cta", layerType: "media", sizing: "strip", defaultAnimation: { enter: "bounce", exit: "fadeIn" } },
  branding: { zone: "branding", layerType: "media", sizing: "badge", defaultAnimation: { enter: "fadeIn", exit: "fadeIn" } },
  sfx: { zone: "overlay", layerType: "media", sizing: "full", defaultAnimation: { enter: "fadeIn", exit: "fadeIn" }, isAudio: "sfx" },
  music: { zone: "overlay", layerType: "media", sizing: "full", defaultAnimation: { enter: "fadeIn", exit: "fadeIn" }, isAudio: "music" },
};

/** Fixed render order for the visual zones — matches the PRD's layer stack. `logo`/`icon`/
 * `chart` map to their own zones (`branding`/`icon`/`chart`) but are ordered here to match
 * Phase 1 behavior (unchanged) relative to the new zones. */
export const ZONE_ORDER: CompositionZone[] = [
  "background",
  "overlay",
  "particles",
  "midground",
  "ui",
  "chart",
  "icon",
  "lowerThird",
  "cta",
  "branding",
];
