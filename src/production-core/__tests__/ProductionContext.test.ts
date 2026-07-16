import { describe, it, expect } from "vitest";
import { buildProductionContext } from "../ProductionContext";
import { emptyVisualMemory } from "../../visual-memory/types";
import { addCharacter, addEnvironment } from "../../visual-memory/VisualMemoryStore";

describe("buildProductionContext", () => {
  it("derives characterIds/locationIds from the real Visual Memory document, not placeholders", () => {
    let vm = emptyVisualMemory();
    vm = addCharacter(vm, { id: "c1", name: "Maya", age: 30, hair: "black", faceId: null, voice: "warm", accent: "US", clothes: "blazer", accessories: [], expressions: [], walkingStyle: "confident", brandRole: "Founder", createdAt: "x", updatedAt: "x" });
    vm = addEnvironment(vm, { id: "e1", name: "Office", description: "d", features: [], lightingNote: "n", floorMaterial: "concrete", aesthetic: "minimal", createdAt: "x", updatedAt: "x" });

    const ctx = buildProductionContext({
      project: { id: "p1", name: "Test", format: "short", aspectRatio: "9:16", fps: 30, themeId: "sarion" },
      brand: { primaryColor: "#000", accentColor: "#fff", fontHeading: "Poppins", fontBody: "Inter" },
      directorModeId: "sarion",
      brandStyleDescriptor: "SARION brand",
      visualMemory: vm,
      generationSettings: { maxRetries: 3, scoreThreshold: 70 },
    });

    expect(ctx.characterIds).toEqual(["c1"]);
    expect(ctx.locationIds).toEqual(["e1"]);
    expect(ctx.goals).toEqual([]); // no goals passed in -> real empty, not fabricated defaults
  });

  it("is an immutable snapshot with a real createdAt timestamp", () => {
    const ctx = buildProductionContext({
      project: { id: "p1", name: "Test", format: "short", aspectRatio: "9:16", fps: 30, themeId: "sarion" },
      brand: { primaryColor: "#000", accentColor: "#fff", fontHeading: "Poppins", fontBody: "Inter" },
      directorModeId: null,
      brandStyleDescriptor: "SARION brand",
      visualMemory: { characters: [], environments: [], props: [], generatedShots: [], uploadedAssetRefs: [], presetsUsed: { cameraPresetIds: [], lightingPresetIds: [], transitionPresetIds: [], colorPresetIds: [] } },
      generationSettings: { maxRetries: 3, scoreThreshold: 70 },
    });
    expect(new Date(ctx.createdAt).toString()).not.toBe("Invalid Date");
    expect(ctx.style.directorModeId).toBeNull();
  });
});
