import { describe, it, expect, beforeAll } from "vitest";
import path from "path";
import os from "os";
import fs from "fs";
import { AssetEngine } from "../AssetEngine";

/**
 * Integration test against the REAL /assets library shipped in this repo
 * (logos/chatgpt, logos/claude, logos/gemini, money/dollar-bill, money/price-card...).
 * This is what proves the spec's example actually works end-to-end:
 * "ChatGPT costs $20" -> ChatGPT logo + money assets.
 */
describe("AssetEngine — integration against the real /assets library", () => {
  let engine: AssetEngine;

  beforeAll(() => {
    const studioRoot = path.resolve(__dirname, "..", "..", "..");
    const indexPath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "sarion-index-")), "asset-index.json");
    engine = new AssetEngine({ assetsRoot: path.join(studioRoot, "assets"), indexPath });
    engine.reindex();
  });

  it("lists the seeded categories", () => {
    const categories = engine.getCategories();
    expect(categories).toContain("logos");
    expect(categories).toContain("money");
  });

  it("resolveAsset finds ChatGPT by name", () => {
    const result = engine.resolveAsset({ type: "logo", name: "ChatGPT" });
    expect(result.matchedBy).not.toBe("placeholder");
    expect(result.asset.id).toBe("chatgpt");
  });

  it("searchAssets('chat gpt') surfaces the ChatGPT logo", () => {
    const results = engine.searchAssets("chat gpt");
    expect(results.some((r) => r.asset.id === "chatgpt")).toBe(true);
  });

  it("searchAssets('money') surfaces dollar bill and price card", () => {
    const ids = engine.searchAssets("money").map((r) => r.asset.id);
    expect(ids).toContain("dollar-bill");
    expect(ids).toContain("price-card");
  });

  it("resolveFromTranscript('ChatGPT costs $20') returns the ChatGPT logo + money assets", () => {
    const resolved = engine.resolveFromTranscript("ChatGPT costs $20");
    const ids = resolved.map((r) => r.asset.id);
    expect(ids).toContain("chatgpt");
    expect(ids).toContain("dollar-bill");
  });

  it("getVariants exposes every style an asset ships", () => {
    const variants = engine.getVariants("logos", "chatgpt");
    expect(variants).toEqual(expect.arrayContaining(["flat", "glass", "dark", "light"]));
  });

  it("never throws on a nonsense transcript line", () => {
    expect(() => engine.resolveFromTranscript("asdkjbasdkjb zzz qqq")).not.toThrow();
  });
});
