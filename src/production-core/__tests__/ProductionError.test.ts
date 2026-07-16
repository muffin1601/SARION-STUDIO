import { describe, it, expect } from "vitest";
import { ValidationError, ProviderError, RenderError, isProductionError, classifyThrownError, ProductionError } from "../ProductionError";

describe("ProductionError taxonomy", () => {
  it("each factory produces a ProductionError with the right name/code/severity/retryable", () => {
    const err = ValidationError("bad input", "ShotPlanner", "Fix the input.");
    expect(isProductionError(err)).toBe(true);
    expect(err.name).toBe("ValidationError");
    expect(err.code).toBe("VALIDATION_ERROR");
    expect(err.severity).toBe("medium");
    expect(err.retryable).toBe(false);
    expect(err.sourceEngine).toBe("ShotPlanner");
  });

  it("ProviderError defaults to retryable, RenderError defaults to non-retryable", () => {
    expect(ProviderError("timeout", "GenerationEngine", "Retry.").retryable).toBe(true);
    expect(RenderError("crashed", "Renderer", "Investigate.").retryable).toBe(false);
  });

  it("overrides can flip the default retryable/severity", () => {
    const err = ProviderError("bad key", "GenerationEngine", "Fix config.", { retryable: false, severity: "critical" });
    expect(err.retryable).toBe(false);
    expect(err.severity).toBe("critical");
  });
});

describe("classifyThrownError", () => {
  it("passes an already-classified ProductionError through unchanged", () => {
    const original = ValidationError("x", "Engine", "y");
    expect(classifyThrownError(original, "OtherEngine")).toBe(original);
  });

  it("maps a GeminiCallError-shaped error to ProviderError", () => {
    class GeminiCallError extends Error {
      kind = "rate_limit";
      constructor(message: string) {
        super(message);
        this.name = "GeminiCallError";
      }
    }
    const classified = classifyThrownError(new GeminiCallError("quota exceeded"), "ShotPlanner");
    expect(classified).toBeInstanceOf(ProductionError);
    expect(classified.name).toBe("ProviderError");
    expect(classified.retryable).toBe(true);
  });

  it("maps a missing-prerequisite message to ValidationError", () => {
    const classified = classifyThrownError(new Error("story.json not found — run analysis first"), "Production");
    expect(classified.name).toBe("ValidationError");
  });

  it("maps an unrecognized error to the UNKNOWN_ERROR catch-all without losing the message", () => {
    const classified = classifyThrownError(new Error("something truly unexpected"), "Engine");
    expect(classified.code).toBe("UNKNOWN_ERROR");
    expect(classified.message).toBe("something truly unexpected");
  });

  it("handles non-Error thrown values", () => {
    const classified = classifyThrownError("a plain string throw", "Engine");
    expect(classified.message).toBe("a plain string throw");
  });
});
