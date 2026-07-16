import { DEFAULT_SAFE_MARGINS, resolveCollisions, type SafeAreaMargins } from "./SafeAreaEngine";
import type { LayoutBox, LayoutTemplateId } from "./types";

type LayoutBuilder = (itemIds: string[]) => LayoutBox[];

const HERO: LayoutBuilder = (ids) => [{ id: ids[0] ?? "hero", xPercent: 50, yPercent: 40, widthPercent: 80, heightPercent: 40 }];

const COMPARISON: LayoutBuilder = (ids) =>
  ids.slice(0, 2).map((id, i) => ({
    id,
    xPercent: i === 0 ? 27 : 73,
    yPercent: 45,
    widthPercent: 40,
    heightPercent: 36,
  }));

const SPLIT_SCREEN: LayoutBuilder = (ids) =>
  ids.slice(0, 2).map((id, i) => ({ id, xPercent: 50, yPercent: i === 0 ? 25 : 55, widthPercent: 92, heightPercent: 26 }));

const TOP5: LayoutBuilder = (ids) =>
  ids.slice(0, 5).map((id, i) => ({ id, xPercent: 50, yPercent: 14 + i * 15, widthPercent: 88, heightPercent: 12 }));

const TIMELINE: LayoutBuilder = (ids) =>
  ids.map((id, i) => ({ id, xPercent: 15 + (i * 70) / Math.max(1, ids.length - 1), yPercent: 45, widthPercent: 24, heightPercent: 24 }));

const DASHBOARD: LayoutBuilder = (ids) => {
  const cols = 2;
  return ids.slice(0, 4).map((id, i) => ({
    id,
    xPercent: 27 + (i % cols) * 46,
    yPercent: 32 + Math.floor(i / cols) * 30,
    widthPercent: 40,
    heightPercent: 26,
  }));
};

const PRICING: LayoutBuilder = (ids) =>
  ids.slice(0, 3).map((id, i) => ({ id, xPercent: 20 + i * 30, yPercent: 45, widthPercent: 26, heightPercent: 42 }));

const STATISTICS: LayoutBuilder = (ids) =>
  ids.slice(0, 4).map((id, i) => ({ id, xPercent: 50, yPercent: 20 + i * 16, widthPercent: 84, heightPercent: 12 }));

const TUTORIAL: LayoutBuilder = (ids) => [
  { id: ids[0] ?? "content", xPercent: 50, yPercent: 35, widthPercent: 88, heightPercent: 40 },
  ...(ids[1] ? [{ id: ids[1], xPercent: 50, yPercent: 75, widthPercent: 60, heightPercent: 10 }] : []),
];

const TEMPLATES: Record<LayoutTemplateId, LayoutBuilder> = {
  hero: HERO,
  comparison: COMPARISON,
  splitScreen: SPLIT_SCREEN,
  top5: TOP5,
  timeline: TIMELINE,
  dashboard: DASHBOARD,
  pricing: PRICING,
  statistics: STATISTICS,
  tutorial: TUTORIAL,
};

/**
 * Builds a cinematic layout for a set of item ids using one of 9 reusable
 * templates, then runs every box through SafeAreaEngine's collision
 * resolver — no two items in the returned layout ever overlap, and none
 * clip outside the frame's safe margins. This is the "no object may overlap,
 * automatic collision avoidance, automatic spacing/alignment" requirement.
 */
export function buildLayout(templateId: LayoutTemplateId, itemIds: string[], margins: SafeAreaMargins = DEFAULT_SAFE_MARGINS): LayoutBox[] {
  const builder = TEMPLATES[templateId] ?? HERO;
  const boxes = builder(itemIds);
  return resolveCollisions(boxes, margins);
}

export function availableTemplates(): LayoutTemplateId[] {
  return Object.keys(TEMPLATES) as LayoutTemplateId[];
}
