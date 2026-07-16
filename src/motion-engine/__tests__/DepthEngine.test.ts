import { describe, it, expect } from "vitest";
import { depthConfigFor, depthHazeBlur, perspectiveScale, zIndexForDepth } from "../DepthEngine";

describe("DepthEngine", () => {
  it("near/mid/far map to increasing z", () => {
    expect(depthConfigFor("near").z).toBeLessThan(depthConfigFor("mid").z);
    expect(depthConfigFor("mid").z).toBeLessThan(depthConfigFor("far").z);
  });

  it("perspectiveScale makes nearer objects bigger", () => {
    expect(perspectiveScale(depthConfigFor("near").z)).toBeGreaterThan(perspectiveScale(depthConfigFor("far").z));
  });

  it("perspectiveScale at z=0 is exactly 1 (no scaling at the focal plane origin)", () => {
    expect(perspectiveScale(0)).toBe(1);
  });

  it("zIndexForDepth gives nearer objects a HIGHER z-index (they composite on top)", () => {
    expect(zIndexForDepth(depthConfigFor("near").z)).toBeGreaterThan(zIndexForDepth(depthConfigFor("far").z));
  });

  it("depthHazeBlur increases monotonically with z", () => {
    expect(depthHazeBlur(depthConfigFor("far").z)).toBeGreaterThan(depthHazeBlur(depthConfigFor("near").z));
  });

  it("depthHazeBlur is 0 at z=0", () => {
    expect(depthHazeBlur(0)).toBe(0);
  });
});
