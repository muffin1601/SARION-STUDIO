import type { ProductionErrorSeverity } from "./types";

export interface ProductionErrorInit {
  code: string;
  message: string;
  severity: ProductionErrorSeverity;
  recoverySuggestion: string;
  retryable: boolean;
  sourceEngine: string;
}

/** Base of the standardized error taxonomy — every subtype below carries the same real,
 * structured fields the PRD lists, mirroring the existing `GeminiCallError` pattern
 * (`src/copilot/GeminiClient.ts`) generalized project-wide. */
export class ProductionError extends Error {
  code: string;
  severity: ProductionErrorSeverity;
  recoverySuggestion: string;
  retryable: boolean;
  sourceEngine: string;

  constructor(init: ProductionErrorInit) {
    super(init.message);
    this.name = "ProductionError";
    this.code = init.code;
    this.severity = init.severity;
    this.recoverySuggestion = init.recoverySuggestion;
    this.retryable = init.retryable;
    this.sourceEngine = init.sourceEngine;
  }
}

function makeFactory(name: string, code: string, defaultSeverity: ProductionErrorSeverity, defaultRetryable: boolean) {
  return (message: string, sourceEngine: string, recoverySuggestion: string, overrides?: Partial<Pick<ProductionErrorInit, "severity" | "retryable">>) => {
    const err = new ProductionError({
      code,
      message,
      severity: overrides?.severity ?? defaultSeverity,
      recoverySuggestion,
      retryable: overrides?.retryable ?? defaultRetryable,
      sourceEngine,
    });
    err.name = name;
    return err;
  };
}

export const ValidationError = makeFactory("ValidationError", "VALIDATION_ERROR", "medium", false);
export const ProviderError = makeFactory("ProviderError", "PROVIDER_ERROR", "high", true);
export const CompositionError = makeFactory("CompositionError", "COMPOSITION_ERROR", "high", false);
export const GenerationError = makeFactory("GenerationError", "GENERATION_ERROR", "medium", true);
export const ContinuityError = makeFactory("ContinuityError", "CONTINUITY_ERROR", "medium", false);
export const RenderError = makeFactory("RenderError", "RENDER_ERROR", "critical", false);
export const AssetError = makeFactory("AssetError", "ASSET_ERROR", "medium", false);
export const ConfigurationError = makeFactory("ConfigurationError", "CONFIGURATION_ERROR", "high", false);

export function isProductionError(err: unknown): err is ProductionError {
  return err instanceof ProductionError;
}

/**
 * Maps an arbitrary thrown error (from any of the 6 wrapped entry points, including engines
 * that predate this phase and still throw plain `Error`/`GeminiCallError`) into the real
 * taxonomy — inspecting the error's own shape, never guessing blindly. Unknown errors become a
 * `ConfigurationError`-adjacent catch-all rather than silently losing the original message.
 */
export function classifyThrownError(err: unknown, sourceEngine: string): ProductionError {
  if (isProductionError(err)) return err;
  const message = err instanceof Error ? err.message : String(err);
  const name = err instanceof Error ? err.name : "";

  if (name === "GeminiCallError") {
    const kind = (err as { kind?: string }).kind;
    return ProviderError(message, sourceEngine, kind === "missing_key" ? "Configure GEMINI_API_KEY." : "Retry — this may be a transient provider issue.", {
      retryable: kind !== "missing_key" && kind !== "invalid_response",
    });
  }
  if (/story\.json not found|direction\.json not found|not found — run analysis/i.test(message)) {
    return ValidationError(message, sourceEngine, "Run the prerequisite pipeline stage first.");
  }
  if (/checklist|asset/i.test(message) && /missing|not found/i.test(message)) {
    return AssetError(message, sourceEngine, "Upload or skip the missing asset(s).");
  }
  if (/continuity/i.test(message)) {
    return ContinuityError(message, sourceEngine, "Review and resolve the flagged continuity findings.");
  }

  return new ProductionError({
    code: "UNKNOWN_ERROR",
    message,
    severity: "medium",
    recoverySuggestion: "Check the production logs for this stage.",
    retryable: false,
    sourceEngine,
  });
}
