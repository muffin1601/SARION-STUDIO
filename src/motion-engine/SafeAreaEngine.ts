import type { LayoutBox } from "./types";

export interface SafeAreaMargins {
  top: number; // percent
  bottom: number;
  left: number;
  right: number;
}

/** Generous bottom margin by default — leaves room for a caption band (Phase 1's Captions.tsx sits ~bottom 220-1500px on a 1920 frame, roughly the bottom 20-25%). */
export const DEFAULT_SAFE_MARGINS: SafeAreaMargins = { top: 6, bottom: 22, left: 6, right: 6 };

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Clamps and, if necessary, rescales a LayoutBox so it never clips outside
 * the safe area — text, logos, and asset overflow are all the same geometry
 * problem, so this one function covers all three from the mission.
 */
export function clampToSafeArea(box: LayoutBox, margins: SafeAreaMargins = DEFAULT_SAFE_MARGINS): LayoutBox {
  const minX = margins.left;
  const maxX = 100 - margins.right;
  const minY = margins.top;
  const maxY = 100 - margins.bottom;
  const availableW = maxX - minX;
  const availableH = maxY - minY;

  let { widthPercent, heightPercent } = box;
  if (widthPercent > availableW) {
    const scale = availableW / widthPercent;
    widthPercent *= scale;
    heightPercent *= scale;
  }
  if (heightPercent > availableH) {
    const scale = availableH / heightPercent;
    widthPercent *= scale;
    heightPercent *= scale;
  }

  const halfW = widthPercent / 2;
  const halfH = heightPercent / 2;
  const xPercent = clamp(box.xPercent, minX + halfW, maxX - halfW);
  const yPercent = clamp(box.yPercent, minY + halfH, maxY - halfH);

  return { ...box, xPercent, yPercent, widthPercent, heightPercent };
}

export function isWithinSafeArea(box: LayoutBox, margins: SafeAreaMargins = DEFAULT_SAFE_MARGINS): boolean {
  const clamped = clampToSafeArea(box, margins);
  return (
    Math.abs(clamped.xPercent - box.xPercent) < 0.01 &&
    Math.abs(clamped.yPercent - box.yPercent) < 0.01 &&
    Math.abs(clamped.widthPercent - box.widthPercent) < 0.01 &&
    Math.abs(clamped.heightPercent - box.heightPercent) < 0.01
  );
}

function boxesOverlap(a: LayoutBox, b: LayoutBox): boolean {
  const aLeft = a.xPercent - a.widthPercent / 2;
  const aRight = a.xPercent + a.widthPercent / 2;
  const aTop = a.yPercent - a.heightPercent / 2;
  const aBottom = a.yPercent + a.heightPercent / 2;
  const bLeft = b.xPercent - b.widthPercent / 2;
  const bRight = b.xPercent + b.widthPercent / 2;
  const bTop = b.yPercent - b.heightPercent / 2;
  const bBottom = b.yPercent + b.heightPercent / 2;
  return aLeft < bRight && aRight > bLeft && aTop < bBottom && aBottom > bTop;
}

/**
 * Nudges later boxes down (in priority order — first box wins its position)
 * until no two boxes overlap. Simple, deterministic, and good enough for the
 * bounded box counts (2-6) CompositionEngine's templates ever produce.
 */
export function resolveCollisions(boxes: LayoutBox[], margins: SafeAreaMargins = DEFAULT_SAFE_MARGINS): LayoutBox[] {
  const resolved: LayoutBox[] = [];

  for (const box of boxes) {
    let candidate = clampToSafeArea(box, margins);
    let guard = 0;
    // Alternates nudging up/down with growing displacement from the box's ORIGINAL
    // position (not the last candidate) — a down-only nudge can get stuck oscillating
    // against the bottom safe-area boundary without ever finding a non-overlapping spot.
    while (resolved.some((r) => boxesOverlap(r, candidate)) && guard < 40) {
      guard += 1;
      const direction = guard % 2 === 0 ? 1 : -1;
      const magnitude = Math.ceil(guard / 2);
      const step = box.heightPercent * 0.6 * magnitude * direction;
      candidate = clampToSafeArea({ ...box, yPercent: box.yPercent + step }, margins);
    }
    resolved.push(candidate);
  }

  return resolved;
}
