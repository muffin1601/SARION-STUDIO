import { describe, it, expect, afterEach } from "vitest";
import { scanAssets } from "../AssetScanner";
import { makeFixtureAssetsRoot, writeAsset, cleanup } from "./testFixtures";

describe("AssetScanner", () => {
  let root: string;
  afterEach(() => cleanup(root));

  it("finds assets with valid metadata.json", () => {
    root = makeFixtureAssetsRoot();
    writeAsset(root, "logos", "widget", { id: "widget", name: "Widget", category: "logos", variants: [] });
    const { assets, issues } = scanAssets(root);
    expect(assets).toHaveLength(1);
    expect(assets[0].name).toBe("Widget");
    expect(issues).toHaveLength(0);
  });

  it("flags a folder with no metadata.json as an issue, not a crash", () => {
    root = makeFixtureAssetsRoot();
    const fs = require("fs");
    const path = require("path");
    fs.mkdirSync(path.join(root, "logos", "broken"), { recursive: true });
    const { assets, issues } = scanAssets(root);
    expect(assets).toHaveLength(0);
    expect(issues[0].reason).toMatch(/missing metadata\.json/);
  });

  it("flags invalid JSON without throwing", () => {
    root = makeFixtureAssetsRoot();
    const fs = require("fs");
    const path = require("path");
    const dir = path.join(root, "logos", "corrupt");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "metadata.json"), "{ not valid json");
    const { issues } = scanAssets(root);
    expect(issues[0].reason).toMatch(/invalid JSON/);
  });

  it("returns an issue instead of throwing when assetsRoot doesn't exist", () => {
    const { assets, issues } = scanAssets("/does/not/exist/anywhere");
    expect(assets).toHaveLength(0);
    expect(issues[0].reason).toMatch(/does not exist/);
  });
});
