import fs from "fs";
import path from "path";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { PROJECTS_DIR, projectDir } from "../paths";
import { readProjectConfig, updateScene, updateLayer, updateCaptionStyleOverride, updateAudioSettings, splitScene, reorderScenes, deleteScene, duplicateScene } from "../buildConfig";
import { evaluateFrame, planBeat } from "@engine/motion-engine/MotionEngine";
import type { ProjectConfig } from "@engine/types";

/**
 * Proves the full "Inspector patch shape -> engineBridge function -> project.config.json
 * on disk -> readProjectConfig -> MotionEngine sees the change" chain the Inspector's 14
 * tabs all rely on — the same chain manually curl-verified for Phase 1's scene mutations,
 * now automated and extended to the Phase 3 fields (motionDirective/effects/layers/captions/audio).
 */
const PROJECT_ID = "test-inspector-fixture";

const BASE_CONFIG: ProjectConfig = {
  meta: {
    id: PROJECT_ID,
    name: "Inspector Fixture",
    format: "short",
    aspectRatio: "9:16",
    fps: 30,
    resolution: "1080p",
    themeId: "sarion",
    motionPackId: "premium-motion",
    captionStyleId: "sarion",
  },
  scenes: [
    {
      id: "scene-a",
      role: "hook",
      startFrame: 0,
      durationFrames: 60,
      voStart: 0,
      voEnd: 2,
      headline: "Hook headline",
      transcriptText: "Hook transcript",
      transitionInPresetId: "fadeIn",
      layers: [{ id: "layer-1", type: "text", props: { text: "hi" } }],
    },
    {
      id: "scene-b",
      role: "cta",
      startFrame: 60,
      durationFrames: 60,
      voStart: 2,
      voEnd: 4,
      headline: "CTA headline",
      transcriptText: "CTA transcript",
      transitionInPresetId: "fadeIn",
      layers: [],
    },
  ],
  audio: {
    voiceoverFile: "voiceover.mp3",
    sfxCues: [{ atFrame: 0, file: "sfx/bass-hit.mp3", volume: 0.7 }],
  },
};

beforeAll(() => {
  fs.mkdirSync(projectDir(PROJECT_ID), { recursive: true });
  fs.writeFileSync(path.join(projectDir(PROJECT_ID), "wizard-answers.json"), JSON.stringify({ projectId: PROJECT_ID }, null, 2));
  fs.writeFileSync(path.join(projectDir(PROJECT_ID), "project.config.json"), JSON.stringify(BASE_CONFIG, null, 2));
});

afterAll(() => {
  fs.rmSync(projectDir(PROJECT_ID), { recursive: true, force: true });
});

describe("Inspector mutation chain (engineBridge -> disk -> MotionEngine)", () => {
  it("updateScene persists a motionDirective that MotionEngine can plan against", () => {
    const updated = updateScene(PROJECT_ID, "scene-a", {
      motionDirective: { camera: { type: "push", speed: "medium" }, motion: { animationPresetId: "scaleGlowPop", intensity: "bold" }, pace: "medium", durationFrames: 60 },
    });
    expect(updated.scenes[0].motionDirective?.camera.type).toBe("push");

    const onDisk = readProjectConfig(PROJECT_ID);
    expect(onDisk?.scenes[0].motionDirective).toEqual(updated.scenes[0].motionDirective);

    const plan = planBeat(onDisk!.scenes[0].motionDirective!, 1);
    const frame = evaluateFrame(plan, 10, 30);
    expect(typeof frame.cameraTransform).toBe("string");
    expect(frame.cameraTransform.length).toBeGreaterThan(0);
  });

  it("updateScene persists effects that change evaluateFrame's layerFilter", () => {
    const beforeDirective = readProjectConfig(PROJECT_ID)!.scenes[0].motionDirective!;
    const withoutEffects = evaluateFrame(planBeat(beforeDirective, 1), 10, 30);

    const updated = updateScene(PROJECT_ID, "scene-a", { effects: [{ type: "bloom", intensity: 0.8 }] });
    const onDisk = readProjectConfig(PROJECT_ID)!;
    expect(onDisk.scenes[0].effects).toEqual([{ type: "bloom", intensity: 0.8 }]);

    const plan = planBeat(onDisk.scenes[0].motionDirective!, 1);
    const withEffects = evaluateFrame(plan, 10, 30, onDisk.scenes[0].effects);
    expect(withEffects.layerFilter).not.toBe(withoutEffects.layerFilter);
    expect(updated.scenes[0].effects).toEqual([{ type: "bloom", intensity: 0.8 }]);
  });

  it("updateScene toggles visible/locked/notes/subtitle and persists them", () => {
    const updated = updateScene(PROJECT_ID, "scene-b", { visible: false, locked: true, notes: "double check VO sync", subtitle: "a subtitle" });
    expect(updated.scenes[1]).toMatchObject({ visible: false, locked: true, notes: "double check VO sync", subtitle: "a subtitle" });
    const onDisk = readProjectConfig(PROJECT_ID)!;
    expect(onDisk.scenes[1].visible).toBe(false);

    // restore for later tests in this file
    updateScene(PROJECT_ID, "scene-b", { visible: true, locked: false });
  });

  it("updateLayer persists a transform/animation/respectSafeArea patch onto a specific layer", () => {
    const updated = updateLayer(PROJECT_ID, "scene-a", "layer-1", {
      transform: { x: 10, y: -5 },
      animation: { enter: "pop", idle: "breathe" },
      respectSafeArea: false,
    });
    const layer = updated.scenes[0].layers.find((l) => l.id === "layer-1")!;
    expect(layer.transform).toEqual({ x: 10, y: -5 });
    expect(layer.animation?.enter).toBe("pop");
    expect(layer.respectSafeArea).toBe(false);

    const onDisk = readProjectConfig(PROJECT_ID)!;
    expect(onDisk.scenes[0].layers[0].respectSafeArea).toBe(false);
  });

  it("updateCaptionStyleOverride persists project-level typography overrides", () => {
    const updated = updateCaptionStyleOverride(PROJECT_ID, { lineHeight: 1.4, align: "left", strokeColor: "#000000", strokeWidth: 2 });
    expect(updated.meta.captionStyleOverride).toMatchObject({ lineHeight: 1.4, align: "left", strokeColor: "#000000", strokeWidth: 2 });
    const onDisk = readProjectConfig(PROJECT_ID)!;
    expect(onDisk.meta.captionStyleOverride?.align).toBe("left");
  });

  it("updateAudioSettings persists music ducking and per-cue fades", () => {
    const updated = updateAudioSettings(PROJECT_ID, { musicDucking: { enabled: true, duckVolume: 0.03 }, sfxCuePatch: { index: 0, fadeInFrames: 5, fadeOutFrames: 8 } });
    expect(updated.audio.musicDucking).toEqual({ enabled: true, duckVolume: 0.03 });
    expect(updated.audio.sfxCues[0]).toMatchObject({ fadeInFrames: 5, fadeOutFrames: 8 });
    const onDisk = readProjectConfig(PROJECT_ID)!;
    expect(onDisk.audio.sfxCues[0].fadeInFrames).toBe(5);
  });

  it("duplicateScene inserts a copy with distinct scene/layer ids directly after the source, persisted to disk", () => {
    const before = readProjectConfig(PROJECT_ID)!;
    const sourceCount = before.scenes.length;
    const source = before.scenes[0];

    const duplicated = duplicateScene(PROJECT_ID, source.id);
    expect(duplicated.scenes).toHaveLength(sourceCount + 1);

    const copy = duplicated.scenes[1];
    expect(copy.id).not.toBe(source.id);
    expect(copy.headline).toBe(source.headline);
    expect(copy.layers.map((l) => l.id)).not.toEqual(source.layers.map((l) => l.id));
    expect(copy.layers).toHaveLength(source.layers.length);

    const onDisk = readProjectConfig(PROJECT_ID)!;
    expect(onDisk.scenes.some((s) => s.id === copy.id)).toBe(true);

    // restore for later tests in this file
    deleteScene(PROJECT_ID, copy.id);
  });

  it("readProjectConfig throws a clear, descriptive error on corrupted JSON instead of an opaque SyntaxError", () => {
    // Regression test for a real, live-verified bug: a raw `JSON.parse` crashed every route
    // that reads project.config.json (confirmed against /preview and /producer) with a bare,
    // bodyless 500 on a corrupted file. This proves the error is now catchable and useful.
    const configFile = path.join(projectDir(PROJECT_ID), "project.config.json");
    const goodConfig = fs.readFileSync(configFile, "utf-8");
    fs.writeFileSync(configFile, "{ this is not valid json");

    expect(() => readProjectConfig(PROJECT_ID)).toThrowError(/project\.config\.json for "test-inspector-fixture" is corrupted/);

    fs.writeFileSync(configFile, goodConfig);
    expect(readProjectConfig(PROJECT_ID)).not.toBeNull();
  });

  it("split/reorder/delete still relayout startFrame correctly alongside the new fields (no regression)", () => {
    const split = splitScene(PROJECT_ID, "scene-a", 30);
    expect(split.scenes).toHaveLength(3);
    expect(split.scenes[0].durationFrames + split.scenes[1].durationFrames).toBe(60);

    const ids = split.scenes.map((s) => s.id);
    const reordered = reorderScenes(PROJECT_ID, [...ids].reverse());
    expect(reordered.scenes[0].startFrame).toBe(0);

    const deleted = deleteScene(PROJECT_ID, reordered.scenes[0].id);
    expect(deleted.scenes).toHaveLength(2);
    expect(deleted.scenes[0].startFrame).toBe(0);
  });
});
