import { describe, it, expect } from "vitest";
import { pickBestVariant, listAvailableStyles } from "../AssetVariants";
import type { IndexedAsset } from "../AssetMetadata";

function asset(variants: IndexedAsset["variants"]): IndexedAsset {
  return {
    id: "x",
    name: "X",
    category: "logos",
    tags: [],
    keywords: [],
    colors: [],
    themes: [],
    variants,
    folder: "/tmp",
  };
}

describe("AssetVariants — fallback chain", () => {
  it("returns exact style+format match when available", () => {
    const a = asset([
      { style: "flat", format: "png", file: "flat.png" },
      { style: "glass", format: "svg", file: "glass.svg" },
    ]);
    const v = pickBestVariant(a, { style: "glass", format: "svg" });
    expect(v?.file).toBe("glass.svg");
  });

  it("falls back 3D -> Glass -> flat -> PNG when requested style is missing", () => {
    const a = asset([
      { style: "flat", format: "svg", file: "flat.svg" },
      { style: "glass", format: "png", file: "glass.png" },
    ]);
    // no 3d variant exists — should fall back to glass (next in the chain)
    const v = pickBestVariant(a, { style: "3d" });
    expect(v?.style).toBe("glass");
  });

  it("prefers higher-quality format within the same style", () => {
    const a = asset([
      { style: "flat", format: "png", file: "flat.png" },
      { style: "flat", format: "svg", file: "flat.svg" },
    ]);
    const v = pickBestVariant(a, { style: "flat" });
    expect(v?.format).toBe("svg");
  });

  it("returns undefined (never throws) for an asset with zero variants", () => {
    const a = asset([]);
    expect(pickBestVariant(a)).toBeUndefined();
  });

  it("lists all available styles for an asset", () => {
    const a = asset([
      { style: "flat", format: "svg", file: "a.svg" },
      { style: "glass", format: "svg", file: "b.svg" },
      { style: "flat", format: "png", file: "c.png" },
    ]);
    expect(listAvailableStyles(a).sort()).toEqual(["flat", "glass"]);
  });
});
