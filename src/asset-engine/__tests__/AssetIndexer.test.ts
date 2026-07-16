import { describe, it, expect, afterEach } from "vitest";
import { buildAssetIndex, autoTag } from "../AssetIndexer";
import { makeFixtureAssetsRoot, writeAsset, cleanup } from "./testFixtures";
import type { IndexedAsset } from "../AssetMetadata";

describe("AssetIndexer", () => {
  let root: string;
  afterEach(() => cleanup(root));

  it("detects a variant file declared in metadata but missing on disk", () => {
    root = makeFixtureAssetsRoot();
    writeAsset(
      root,
      "logos",
      "ghost",
      {
        id: "ghost",
        name: "Ghost",
        category: "logos",
        variants: [{ style: "flat", format: "svg", file: "missing.svg" }],
      },
      {} // no files actually written
    );
    const index = buildAssetIndex(root);
    expect(index.validationIssues.some((i) => i.reason.includes("variant file missing on disk"))).toBe(true);
  });

  it("flags an asset with zero variants as an error", () => {
    root = makeFixtureAssetsRoot();
    writeAsset(root, "logos", "empty", { id: "empty", name: "Empty", category: "logos", variants: [] }, {});
    const index = buildAssetIndex(root);
    expect(index.validationIssues.some((i) => i.reason === "no variants declared")).toBe(true);
  });

  it("detects duplicate ids within the same category", () => {
    root = makeFixtureAssetsRoot();
    // two different folders both declaring id "dup" in the same category
    writeAsset(root, "logos", "dup-a", { id: "dup", name: "Dup A", category: "logos", variants: [] });
    writeAsset(root, "logos", "dup-b", { id: "dup", name: "Dup B", category: "logos", variants: [] });
    const index = buildAssetIndex(root);
    expect(index.duplicateIds).toContain("logos/dup");
  });

  it("counts assets per category correctly", () => {
    root = makeFixtureAssetsRoot();
    writeAsset(root, "logos", "a", { id: "a", name: "A", category: "logos", variants: [{ style: "flat", format: "svg", file: "flat.svg" }] });
    writeAsset(root, "money", "b", { id: "b", name: "B", category: "money", variants: [{ style: "flat", format: "svg", file: "flat.svg" }] });
    const index = buildAssetIndex(root);
    expect(index.categories.logos).toBe(1);
    expect(index.categories.money).toBe(1);
    expect(index.totalAssets).toBe(2);
  });

  it("autoTag derives tags/keywords from name/id when metadata omits them", () => {
    const asset: IndexedAsset = {
      id: "arrow-down",
      name: "Arrow Down",
      category: "icons",
      tags: [],
      keywords: [],
      colors: [],
      themes: [],
      variants: [],
      folder: "",
    };
    const { tags, keywords, autoTagged } = autoTag(asset);
    expect(autoTagged).toBe(true);
    expect(tags).toContain("arrow");
    expect(tags).toContain("down");
    expect(keywords).toContain("arrow down");
  });

  it("autoTag leaves authored tags/keywords untouched", () => {
    const asset: IndexedAsset = {
      id: "x",
      name: "X",
      category: "icons",
      tags: ["custom"],
      keywords: ["custom keyword"],
      colors: [],
      themes: [],
      variants: [],
      folder: "",
    };
    const { tags, autoTagged } = autoTag(asset);
    expect(autoTagged).toBe(false);
    expect(tags).toEqual(["custom"]);
  });
});
