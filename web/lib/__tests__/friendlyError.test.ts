import { describe, it, expect } from "vitest";
import { ApiError, friendlyErrorMessage } from "../friendlyError";

/** Regression coverage for a real, observed problem: an unhandled Gemini rate-limit/quota
 * error previously reached the UI as a raw, multi-hundred-character nested JSON blob (verified
 * live in the CopilotPanel toast and the Director Screen's reasoning error). Every classified
 * kind must map to a short, human sentence instead. */
describe("friendlyErrorMessage", () => {
  it("maps every known ApiErrorKind to a short, human sentence", () => {
    const kinds = ["rate_limit", "quota", "timeout", "network", "invalid_response", "missing_key"] as const;
    for (const kind of kinds) {
      const message = friendlyErrorMessage(new ApiError("raw provider text", kind));
      expect(message).not.toContain("raw provider text");
      expect(message.length).toBeGreaterThan(0);
      expect(message.length).toBeLessThan(150);
    }
  });

  it("falls back to a generic message for an unclassified error", () => {
    expect(friendlyErrorMessage(new Error("some raw internal error"))).toBe("Something went wrong. Try again.");
  });

  it("falls back to a custom message when provided", () => {
    expect(friendlyErrorMessage(new Error("x"), "Custom fallback")).toBe("Custom fallback");
  });
});
