import { buildLayout } from "../motion-engine/CompositionEngine";
import type { LayoutTemplateId, LayoutBox } from "../motion-engine/types";
import type { CompositionZone } from "./CategoryRules";

const ZONE_TEMPLATE: Partial<Record<CompositionZone, LayoutTemplateId>> = {
  midground: "dashboard",
  ui: "dashboard",
  lowerThird: "timeline",
};

/** Default single-item anchor per zone — matches the PRD's explicit placement guidance (logo
 * top-left, chart bottom-right, speaker/hero image center, CTA bottom-center, background full
 * screen). This is what a zone with exactly one resolved item uses directly, bypassing
 * `buildLayout`'s generic content-agnostic HERO box — real bug found in verification: two
 * different single-item zones (e.g. a logo and an image) both resolving to HERO's identical
 * centered box made them render exactly on top of each other. `buildLayout`'s real
 * collision-avoided templates are still used for zones with 2+ items (see `planLayout` below). */
const ZONE_ANCHOR: Record<CompositionZone, { xPercent: number; yPercent: number; widthPercent: number; heightPercent: number }> = {
  background: { xPercent: 50, yPercent: 50, widthPercent: 100, heightPercent: 100 },
  overlay: { xPercent: 50, yPercent: 50, widthPercent: 100, heightPercent: 100 },
  particles: { xPercent: 50, yPercent: 50, widthPercent: 100, heightPercent: 100 },
  midground: { xPercent: 50, yPercent: 42, widthPercent: 70, heightPercent: 40 }, // speaker/hero image → center
  ui: { xPercent: 50, yPercent: 60, widthPercent: 50, heightPercent: 22 },
  chart: { xPercent: 72, yPercent: 74, widthPercent: 40, heightPercent: 24 }, // bottom-right
  icon: { xPercent: 22, yPercent: 22, widthPercent: 20, heightPercent: 20 }, // top-left-ish, distinct from logo
  lowerThird: { xPercent: 50, yPercent: 88, widthPercent: 90, heightPercent: 10 },
  cta: { xPercent: 50, yPercent: 88, widthPercent: 60, heightPercent: 12 }, // bottom-center
  branding: { xPercent: 16, yPercent: 12, widthPercent: 16, heightPercent: 16 }, // top-left, small
};

/** Picks a layout template by item count within a zone (more items → a template built for
 * that count), falling back to the zone's usual template. */
function templateFor(zone: CompositionZone, count: number): LayoutTemplateId {
  if (count <= 1) return "hero";
  if (count === 2) return "splitScreen";
  if (count <= 4) return ZONE_TEMPLATE[zone] ?? "dashboard";
  return "top5";
}

export interface PlacedBox {
  id: string;
  box: LayoutBox;
}

/**
 * Places a set of same-zone item ids using the existing collision-free layout templates
 * (`motion-engine/CompositionEngine.ts:buildLayout`) — no new geometry code, reuses the real
 * SafeAreaEngine-backed collision avoidance already built for the Copilot/Inspector layout
 * system.
 */
export function planLayout(zone: CompositionZone, itemIds: string[]): PlacedBox[] {
  if (itemIds.length === 0) return [];
  if (itemIds.length === 1) {
    return [{ id: itemIds[0], box: { id: itemIds[0], ...ZONE_ANCHOR[zone] } }];
  }
  const templateId = templateFor(zone, itemIds.length);
  const boxes = buildLayout(templateId, itemIds);
  return boxes.map((box) => ({ id: box.id, box }));
}

/** Converts a LayoutBox (absolute percent space) into a Layer.transform — center-anchored
 * offset PLUS a real width/height, so a "card" is actually a smaller box (not a full-bleed
 * layer merely translated/scaled, which a `media` layer's `objectFit: cover` would just
 * re-fill regardless of scale — verified live: a scale>1 on a full-size box makes it MORE
 * full-screen, not smaller, which is what originally caused the layout collision bug). */
export function boxToTransform(box: LayoutBox): { x: number; y: number; width: number; height: number } {
  return {
    x: box.xPercent - 50,
    y: box.yPercent - 50,
    width: box.widthPercent,
    height: box.heightPercent,
  };
}
