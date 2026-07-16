import { describe, it, expect } from "vitest";
import { planPatternInterrupts } from "../RetentionEngine";
import { getPlatformProfile } from "../PacingEngine";

describe("RetentionEngine", () => {
  const shorts = getPlatformProfile("shorts");

  it("never leaves a long beat with zero pattern interrupts", () => {
    const interrupts = planPatternInterrupts(0, 15, "medium", shorts, false);
    expect(interrupts.length).toBeGreaterThan(0);
  });

  it("returns no interrupts for a beat shorter than the cadence window", () => {
    const interrupts = planPatternInterrupts(0, 1.5, "medium", shorts, false);
    expect(interrupts).toHaveLength(0);
  });

  it("uses a tighter cadence for fast beats than slow beats", () => {
    const fastInterrupts = planPatternInterrupts(0, 20, "fast", shorts, false);
    const slowInterrupts = planPatternInterrupts(0, 20, "slow", shorts, false);
    expect(fastInterrupts.length).toBeGreaterThanOrEqual(slowInterrupts.length);
  });

  it("prefers a 'statistic' interrupt when the beat has a numeric topic", () => {
    const interrupts = planPatternInterrupts(0, 10, "medium", shorts, true);
    expect(interrupts.some((i) => i.type === "statistic")).toBe(true);
  });

  it("every interrupt timestamp falls within the beat's duration", () => {
    const interrupts = planPatternInterrupts(10, 12, "fast", shorts, false);
    for (const interrupt of interrupts) {
      expect(interrupt.atSecond).toBeGreaterThanOrEqual(10);
      expect(interrupt.atSecond).toBeLessThan(22);
    }
  });
});
