import { describe, it, expect } from "vitest";
import { cinematicPushGraph, dataPointPopGraph, evaluateGraph, heroRevealGraph, withOvershoot } from "../AnimationComposer";

describe("AnimationComposer", () => {
  it("heroRevealGraph starts invisible and ends fully opaque and at rest scale", () => {
    const graph = heroRevealGraph(60, 1);
    const start = evaluateGraph(graph, 0, 30);
    const end = evaluateGraph(graph, 60, 30);
    expect(start.properties.opacity).toBe(0);
    expect(end.properties.opacity).toBeCloseTo(1, 1);
    expect(end.properties.scale).toBeCloseTo(1, 1);
  });

  it("heroRevealGraph includes an anticipation dip before the pop (scale < rest scale early on)", () => {
    const graph = heroRevealGraph(60, 1);
    const veryStart = evaluateGraph(graph, 0, 30);
    expect(veryStart.properties.scale).toBeLessThan(1);
  });

  it("heroRevealGraph produces particles and lighting", () => {
    const graph = heroRevealGraph(60, 1);
    const result = evaluateGraph(graph, 20, 30);
    expect(result.particles.length).toBeGreaterThan(0);
    expect(result.lightingCss.filter).toBeDefined();
  });

  it("dataPointPopGraph and cinematicPushGraph evaluate without throwing across their full duration", () => {
    for (const graph of [dataPointPopGraph(45, 2), cinematicPushGraph(45, 3)]) {
      for (let f = 0; f <= 45; f += 5) {
        expect(() => evaluateGraph(graph, f, 30)).not.toThrow();
      }
    }
  });

  it("withOvershoot interpolates from the start value at progress 0 and reaches the end value at progress 1", () => {
    expect(withOvershoot(0, 10, 0)).toBeCloseTo(0, 1);
    expect(withOvershoot(0, 10, 1)).toBeCloseTo(10, 5);
  });
});
