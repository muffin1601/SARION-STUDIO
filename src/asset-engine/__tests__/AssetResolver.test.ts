import { describe, it, expect, afterEach } from "vitest";
import { AssetDatabase } from "../AssetDatabase";
import { AssetLoader } from "../AssetLoader";
import { AssetResolver } from "../AssetResolver";
import { makeFixtureAssetsRoot, writeAsset, cleanup } from "./testFixtures";
import path from "path";
import fs from "fs";

describe("AssetResolver", () => {
  let root: string;
  afterEach(() => cleanup(root));

  function setup() {
    root = makeFixtureAssetsRoot();
    writeAsset(
      root,
      "logos",
      "chatgpt",
      {
        id: "chatgpt", name: "ChatGPT", category: "logos",
        tags: ["ai"], keywords: [], colors: ["#10A37F"], themes: [],
        variants: [
          { style: "flat", format: "svg", file: "flat.svg" },
          { style: "glass", format: "svg", file: "glass.svg" },
        ],
      },
      { "flat.svg": "<svg/>", "glass.svg": "<svg/>" }
    );
    const db = new AssetDatabase(root, path.join(root, "asset-index.json"));
    const loader = new AssetLoader(root);
    return new AssetResolver(db, loader);
  }

  it("resolves an exact id match by slugified name", () => {
    const resolver = setup();
    const result = resolver.resolve({ type: "logo", name: "ChatGPT" });
    expect(result.matchedBy).toBe("exact");
    expect(result.loaded.publicPath).toContain("chatgpt");
  });

  it("applies theme style preference (glass) when resolving", () => {
    const resolver = setup();
    const result = resolver.resolve({ type: "logo", name: "ChatGPT", theme: "sarion" });
    expect(result.loaded.variant.style).toBe("glass");
  });

  it("returns a placeholder (never throws) for an unknown asset", () => {
    const resolver = setup();
    const result = resolver.resolve({ type: "logo", name: "TotallyUnknownBrandXyz" });
    expect(result.matchedBy).toBe("placeholder");
    expect(result.asset.id).toBe("__placeholder__");
  });

  it("falls back to placeholder when the variant file is declared but missing on disk", () => {
    root = makeFixtureAssetsRoot();
    writeAsset(
      root,
      "logos",
      "ghost",
      { id: "ghost", name: "Ghost", category: "logos", tags: [], keywords: [], colors: [], themes: [], variants: [{ style: "flat", format: "svg", file: "flat.svg" }] },
      {} // flat.svg never written
    );
    const db = new AssetDatabase(root, path.join(root, "asset-index.json"));
    const loader = new AssetLoader(root);
    const resolver = new AssetResolver(db, loader);
    const result = resolver.resolve({ type: "logo", name: "Ghost" });
    expect(result.matchedBy).toBe("placeholder");
  });
});
