import { describe, it, expect, beforeAll } from "vitest";
import path from "path";
import os from "os";
import fs from "fs";
import { AssetEngine } from "../../asset-engine/AssetEngine";
import { resolveSceneAssets, type AssetOverrideMap } from "../resolveSceneAssets";
import type { Scene } from "../../types";

/**
 * Regression coverage for a real, verified bug: rebuilding a project always re-derived every
 * layer's assetRef from the Asset Engine's own opinion, silently discarding any asset a
 * founder had explicitly selected in the Inspector. These tests prove the priority order the
 * bug report requires — user > pinned > AI exact > AI search > placeholder — and specifically
 * that a user override survives a full "rebuild" (a second `resolveSceneAssets` call), which
 * is exactly the scenario that was broken.
 */
describe("resolveSceneAssets — asset priority resolver", () => {
  let engine: AssetEngine;

  beforeAll(() => {
    const studioRoot = path.resolve(__dirname, "..", "..", "..");
    const indexPath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "sarion-index-")), "asset-index.json");
    engine = new AssetEngine({ assetsRoot: path.join(studioRoot, "assets"), indexPath });
    engine.reindex();
  });

  function sceneWithLogo(brand: string): Scene {
    return {
      id: "scene-1",
      role: "hook",
      startFrame: 0,
      durationFrames: 60,
      voStart: 0,
      voEnd: 2,
      headline: "test",
      transcriptText: "test",
      transitionInPresetId: "fadeIn",
      layers: [{ id: "logo-layer", type: "logoBadge", props: { brand } }],
    };
  }

  it("with no override, resolves via the real Asset Engine (priority 3/4: exact or search)", () => {
    const [resolved] = resolveSceneAssets([sceneWithLogo("ChatGPT")], engine, "sarion");
    const assetRef = resolved.layers[0].props.assetRef as { matchedBy: string; publicPath: string | null };
    expect(["exact", "search"]).toContain(assetRef.matchedBy);
    expect(assetRef.publicPath).not.toBeNull();
  });

  it("a user override always wins over the Asset Engine's own resolution (priority 1)", () => {
    const overrides: AssetOverrideMap = {
      "scene-1::logo-layer": { priority: "user", name: "Custom Pick", publicPath: "assets/logos/claude/glass.svg", colors: ["#D97757"] },
    };
    const [resolved] = resolveSceneAssets([sceneWithLogo("ChatGPT")], engine, "sarion", overrides);
    const assetRef = resolved.layers[0].props.assetRef as { matchedBy: string; publicPath: string | null; name: string };
    expect(assetRef.matchedBy).toBe("user");
    expect(assetRef.name).toBe("Custom Pick");
    expect(assetRef.publicPath).toBe("assets/logos/claude/glass.svg");
  });

  it("a pinned override wins over the Asset Engine's own resolution (priority 2)", () => {
    const overrides: AssetOverrideMap = {
      "scene-1::logo-layer": { priority: "pinned", name: "ChatGPT", publicPath: "assets/logos/chatgpt/glass.svg", colors: [] },
    };
    const [resolved] = resolveSceneAssets([sceneWithLogo("ChatGPT")], engine, "sarion", overrides);
    const assetRef = resolved.layers[0].props.assetRef as { matchedBy: string };
    expect(assetRef.matchedBy).toBe("pinned");
  });

  it("REGRESSION: a user override survives a second resolveSceneAssets call (simulated rebuild)", () => {
    const overrides: AssetOverrideMap = {
      "scene-1::logo-layer": { priority: "user", name: "Gemini (my pick)", publicPath: "assets/logos/gemini/glass.svg", colors: ["#4285F4"] },
    };
    // First "build"
    const firstBuild = resolveSceneAssets([sceneWithLogo("ChatGPT")], engine, "sarion", overrides);
    // Second "build" (rebuild) — the exact scenario that used to silently discard the override
    const secondBuild = resolveSceneAssets(firstBuild, engine, "sarion", overrides);
    const assetRef = secondBuild[0].layers[0].props.assetRef as { name: string; publicPath: string | null };
    expect(assetRef.name).toBe("Gemini (my pick)");
    expect(assetRef.publicPath).toBe("assets/logos/gemini/glass.svg");
  });

  it("without an override, a rebuild has no memory — this is why overrides must be persisted, not inferred", () => {
    // No overrides passed at all: two consecutive builds both independently ask the engine,
    // with no way to know a human ever touched this layer.
    const first = resolveSceneAssets([sceneWithLogo("ChatGPT")], engine, "sarion");
    const second = resolveSceneAssets(first, engine, "sarion");
    const ref1 = first[0].layers[0].props.assetRef as { matchedBy: string };
    const ref2 = second[0].layers[0].props.assetRef as { matchedBy: string };
    expect(ref1.matchedBy).not.toBe("user");
    expect(ref2.matchedBy).not.toBe("user");
  });

  it("multi-asset layers (iconCascade) apply overrides per brand index independently", () => {
    const scene: Scene = {
      ...sceneWithLogo("ignored"),
      layers: [{ id: "cascade", type: "iconCascade", props: { brands: ["ChatGPT", "Claude", "Gemini"] } }],
    };
    const overrides: AssetOverrideMap = {
      "scene-1::cascade::1": { priority: "user", name: "Custom Claude", publicPath: "assets/logos/claude/glass.svg", colors: [] },
    };
    const [resolved] = resolveSceneAssets([scene], engine, "sarion", overrides);
    const assetRefs = resolved.layers[0].props.assetRefs as Array<{ matchedBy: string; name: string }>;
    expect(assetRefs[0].matchedBy).not.toBe("user");
    expect(assetRefs[1].matchedBy).toBe("user");
    expect(assetRefs[1].name).toBe("Custom Claude");
    expect(assetRefs[2].matchedBy).not.toBe("user");
  });

  it("falls back to placeholder (priority 5) for a brand nothing matches", () => {
    const [resolved] = resolveSceneAssets([sceneWithLogo("Totally Unknown Brand Xyz123")], engine, "sarion");
    const assetRef = resolved.layers[0].props.assetRef as { matchedBy: string; publicPath: string | null };
    expect(assetRef.matchedBy).toBe("placeholder");
    expect(assetRef.publicPath).toBeNull();
  });
});
