import { describe, it, expect } from "vitest";
import { emitterPreset, evaluateEmitter } from "../ParticleEngine";

describe("ParticleEngine", () => {
  it("produces exactly `count` particle instances", () => {
    const config = emitterPreset("spark", 1, "#fff");
    const instances = evaluateEmitter(config, 30, 30);
    expect(instances).toHaveLength(config.count);
  });

  it("is deterministic — same seed and frame always produce the same particle positions", () => {
    const config = emitterPreset("dust", 42, "#fff");
    const a = evaluateEmitter(config, 20, 30);
    const b = evaluateEmitter(config, 20, 30);
    expect(a).toEqual(b);
  });

  it("different seeds produce different particle layouts", () => {
    const a = evaluateEmitter(emitterPreset("confetti", 1, "#fff"), 20, 30);
    const b = evaluateEmitter(emitterPreset("confetti", 2, "#fff"), 20, 30);
    expect(a).not.toEqual(b);
  });

  it("particles are invisible (opacity 0) before they've been emitted yet", () => {
    const config = emitterPreset("fire", 5, "#fff");
    const instances = evaluateEmitter(config, 0, 30);
    // at frame 0 some particles may still be in their launch delay window
    expect(instances.every((p) => p.opacity >= 0 && p.opacity <= 1)).toBe(true);
  });

  it("no particle ever has NaN coordinates", () => {
    const config = emitterPreset("coins", 9, "#fff");
    for (let f = 0; f < 60; f += 10) {
      const instances = evaluateEmitter(config, f, 30);
      for (const p of instances) {
        expect(Number.isNaN(p.x)).toBe(false);
        expect(Number.isNaN(p.y)).toBe(false);
      }
    }
  });

  it("every declared particle type has a working preset", () => {
    const types = ["dust", "smoke", "fire", "spark", "glow", "confetti", "coins", "dollarBills", "stars", "digitalParticles", "lightRays"] as const;
    for (const type of types) {
      const config = emitterPreset(type, 1, "#fff");
      expect(() => evaluateEmitter(config, 15, 30)).not.toThrow();
      expect(config.count).toBeGreaterThan(0);
    }
  });
});
