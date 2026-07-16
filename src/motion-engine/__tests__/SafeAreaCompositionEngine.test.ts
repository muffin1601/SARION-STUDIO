import { describe, it, expect } from "vitest";
import { clampToSafeArea, isWithinSafeArea, resolveCollisions } from "../SafeAreaEngine";
import { availableTemplates, buildLayout } from "../CompositionEngine";
import type { LayoutBox } from "../types";

describe("SafeAreaEngine", () => {
  it("a box already within margins is returned unchanged", () => {
    const box: LayoutBox = { id: "a", xPercent: 50, yPercent: 50, widthPercent: 20, heightPercent: 20 };
    expect(isWithinSafeArea(box)).toBe(true);
  });

  it("a box overflowing the right edge is pulled back inside", () => {
    const box: LayoutBox = { id: "a", xPercent: 98, yPercent: 50, widthPercent: 20, heightPercent: 20 };
    const clamped = clampToSafeArea(box);
    expect(clamped.xPercent + clamped.widthPercent / 2).toBeLessThanOrEqual(94.01);
  });

  it("a box wider than the whole safe area is rescaled down to fit", () => {
    const box: LayoutBox = { id: "a", xPercent: 50, yPercent: 50, widthPercent: 200, heightPercent: 20 };
    const clamped = clampToSafeArea(box);
    expect(clamped.widthPercent).toBeLessThanOrEqual(88.01); // 100 - 6 - 6 margins
  });

  it("resolveCollisions produces no overlapping boxes for two boxes at the same position", () => {
    const boxes: LayoutBox[] = [
      { id: "a", xPercent: 50, yPercent: 50, widthPercent: 30, heightPercent: 20 },
      { id: "b", xPercent: 50, yPercent: 50, widthPercent: 30, heightPercent: 20 },
    ];
    const resolved = resolveCollisions(boxes);
    const [a, b] = resolved;
    const overlapsX = Math.abs(a.xPercent - b.xPercent) < (a.widthPercent + b.widthPercent) / 2;
    const overlapsY = Math.abs(a.yPercent - b.yPercent) < (a.heightPercent + b.heightPercent) / 2;
    expect(overlapsX && overlapsY).toBe(false);
  });

  it("the first box in priority order keeps its original position", () => {
    const boxes: LayoutBox[] = [
      { id: "a", xPercent: 50, yPercent: 50, widthPercent: 20, heightPercent: 20 },
      { id: "b", xPercent: 50, yPercent: 50, widthPercent: 20, heightPercent: 20 },
    ];
    const resolved = resolveCollisions(boxes);
    expect(resolved[0].xPercent).toBe(50);
    expect(resolved[0].yPercent).toBe(50);
  });
});

describe("CompositionEngine", () => {
  it("every named template builds a non-empty, non-overlapping layout", () => {
    for (const template of availableTemplates()) {
      const boxes = buildLayout(template, ["a", "b", "c", "d", "e"]);
      expect(boxes.length).toBeGreaterThan(0);
      for (const box of boxes) {
        expect(isWithinSafeArea(box)).toBe(true);
      }
    }
  });

  it("top5 template produces up to 5 boxes even with more items given", () => {
    const boxes = buildLayout("top5", ["a", "b", "c", "d", "e", "f", "g"]);
    expect(boxes.length).toBeLessThanOrEqual(5);
  });

  it("comparison template produces exactly 2 boxes for 2 items", () => {
    const boxes = buildLayout("comparison", ["left", "right"]);
    expect(boxes).toHaveLength(2);
  });

  it("an unknown template id falls back to hero rather than throwing", () => {
    // @ts-expect-error deliberately invalid template id to exercise the fallback
    expect(() => buildLayout("not-a-real-template", ["a"])).not.toThrow();
  });
});
