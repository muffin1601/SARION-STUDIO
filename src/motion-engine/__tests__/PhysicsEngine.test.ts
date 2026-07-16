import { describe, it, expect } from "vitest";
import { bounceHeight, overshootCurve, positionAtTime, resolveCollision, velocityAtTime } from "../PhysicsEngine";

describe("PhysicsEngine", () => {
  it("velocity decays toward zero under drag over time", () => {
    const v0 = velocityAtTime({ x: 100, y: 0, z: 0 }, 0.5, 0);
    const v1 = velocityAtTime({ x: 100, y: 0, z: 0 }, 0.5, 1);
    const v5 = velocityAtTime({ x: 100, y: 0, z: 0 }, 0.5, 5);
    expect(v0.x).toBe(100);
    expect(v1.x).toBeLessThan(v0.x);
    expect(v5.x).toBeLessThan(v1.x);
  });

  it("gravity pulls a body's y position forward over time (no drag)", () => {
    const body = { mass: 1, velocity: { x: 0, y: 0, z: 0 }, drag: 0, elasticity: 0.5, gravity: 500 };
    const early = positionAtTime(body, 0.5);
    const late = positionAtTime(body, 1.5);
    expect(late.y).toBeGreaterThan(early.y);
  });

  it("bounceHeight starts at dropHeight and returns to ~0 at ground contact", () => {
    const h0 = bounceHeight(0, 100, 0.6);
    expect(h0).toBe(100);
    const hGround = bounceHeight(Math.sqrt((2 * 100) / 1400), 100, 0.6);
    expect(hGround).toBeLessThan(5);
  });

  it("bounceHeight never goes negative", () => {
    for (let t = 0; t < 3; t += 0.05) {
      expect(bounceHeight(t, 100, 0.6)).toBeGreaterThanOrEqual(0);
    }
  });

  it("later bounces have a lower peak than the first (energy loss)", () => {
    // sample across a wide time range and confirm the max height found after the first bounce ends is lower than the drop height
    const firstBounceDuration = Math.sqrt((2 * 100) / 1400);
    let laterMax = 0;
    for (let t = firstBounceDuration + 0.01; t < firstBounceDuration * 3; t += 0.01) {
      laterMax = Math.max(laterMax, bounceHeight(t, 100, 0.6));
    }
    expect(laterMax).toBeLessThan(100);
  });

  it("overshootCurve settles at exactly 1 when progress reaches 1", () => {
    expect(overshootCurve(1)).toBe(1);
  });

  it("overshootCurve starts at 0", () => {
    expect(overshootCurve(0)).toBeCloseTo(0, 1);
  });

  it("resolveCollision conserves momentum for a fully elastic collision", () => {
    const a = { mass: 1, velocity: 10 };
    const b = { mass: 1, velocity: -10 };
    const result = resolveCollision(a, b, 1);
    const momentumBefore = a.mass * a.velocity + b.mass * b.velocity;
    const momentumAfter = a.mass * result.a + b.mass * result.b;
    expect(momentumAfter).toBeCloseTo(momentumBefore, 5);
  });

  it("resolveCollision with elasticity 0 leaves both bodies at the same (inelastic) velocity", () => {
    const result = resolveCollision({ mass: 2, velocity: 10 }, { mass: 2, velocity: 0 }, 0);
    expect(result.a).toBeCloseTo(result.b, 5);
  });
});
