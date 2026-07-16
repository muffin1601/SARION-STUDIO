import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { readJsonBody, readFormData } from "../http";

/**
 * Regression coverage for a real, live-verified bug: `req.json()`/`req.formData()` throw raw,
 * uncaught errors on a malformed body — Next.js turns that into a bare, empty 500 with no
 * error message for the client (confirmed against `/producer/history`, `/voice`, and
 * `/assets/upload` before this fix). Every route reading a body should go through these
 * helpers instead of calling `req.json()`/`req.formData()` directly.
 */
describe("readJsonBody", () => {
  it("returns ok:true with the parsed body for valid JSON", async () => {
    const req = new NextRequest("http://localhost/api/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hello: "world" }),
    });
    const result = await readJsonBody<{ hello: string }>(req);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.hello).toBe("world");
  });

  it("returns a structured 400 response instead of throwing on malformed JSON", async () => {
    const req = new NextRequest("http://localhost/api/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "not valid json{{{",
    });
    const result = await readJsonBody(req);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(400);
      const body = await result.response.json();
      expect(body.error).toBe("Request body must be valid JSON");
    }
  });
});

describe("readFormData", () => {
  it("returns ok:true with the parsed FormData for a real multipart body", async () => {
    const form = new FormData();
    form.set("name", "test-asset");
    const req = new NextRequest("http://localhost/api/test", { method: "POST", body: form });
    const result = await readFormData(req);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.get("name")).toBe("test-asset");
  });

  it("returns a structured 400 response instead of throwing when Content-Type isn't multipart", async () => {
    const req = new NextRequest("http://localhost/api/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ not: "formdata" }),
    });
    const result = await readFormData(req);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(400);
      const body = await result.response.json();
      expect(body.error).toBe("Request must be sent as multipart/form-data");
    }
  });
});
