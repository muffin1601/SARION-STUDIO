import { describe, it, expect } from "vitest";
import { bindGeneratedShotsToScene } from "../SceneAssetBinder";
import type { ShotResolution } from "../AssetPrioritizer";
import type { ProductionShot } from "../../director-ai/types";

function shot(id: string, startFrame: number, durationFrames: number): ProductionShot {
  return {
    id, beatId: "beat-1", order: 0, shotType: "medium", lensMm: 35, movement: "static", durationSeconds: 3,
    emotion: "curious", composition: "centered", characterNames: [], environmentName: null, propNames: [],
    startFrame, durationFrames, lighting: "studio",
    prompt: { shotId: id, subject: "s", environment: "e", props: [], lighting: "studio", lens: "35mm", composition: "centered", movement: "static", emotion: "curious", style: "clean", cameraPath: "none", colorPalette: [], durationSeconds: 3, aspectRatio: "9:16", frameRate: 30, resolution: "1080p", negativePrompts: [] },
    decision: { action: "generate", contentKey: `${id}-key`, reason: "test" },
  };
}

describe("SceneAssetBinder — bindGeneratedShotsToScene", () => {
  it("emits one full-frame layer per usable resolution, using the shot's own frame range", () => {
    const resolutions: ShotResolution[] = [
      { shot: shot("s1", 0, 90), resolved: { source: "generated_approved", publicPath: "s1.mp4", shotId: "s1", matchedBy: "approved-generation" } },
      { shot: shot("s2", 90, 60), resolved: { source: "generated_reused", publicPath: "s2.mp4", shotId: "s2", matchedBy: "unreviewed-successful-generation" } },
    ];
    const layers = bindGeneratedShotsToScene(resolutions);
    expect(layers).toHaveLength(2);
    expect(layers[0]).toMatchObject({ id: "generated-s1", type: "media", props: { src: "s1.mp4", mediaType: "video", volume: 0 }, transform: { x: 0, y: 0, width: 100, height: 100 }, startFrame: 0, durationFrames: 90 });
    expect(layers[1]).toMatchObject({ id: "generated-s2", startFrame: 90, durationFrames: 60 });
  });

  it("skips missing and visual_memory-without-path resolutions", () => {
    const resolutions: ShotResolution[] = [
      { shot: shot("s1", 0, 90), resolved: { source: "missing", publicPath: null, shotId: "s1", matchedBy: "no-resolvable-asset" } },
    ];
    expect(bindGeneratedShotsToScene(resolutions)).toEqual([]);
  });

  it("includes visual_memory resolutions with a real publicPath", () => {
    const resolutions: ShotResolution[] = [
      { shot: shot("s1", 0, 90), resolved: { source: "visual_memory", publicPath: "old.mp4", shotId: "old-shot", matchedBy: "visual-memory-reuse" } },
    ];
    const layers = bindGeneratedShotsToScene(resolutions);
    expect(layers).toHaveLength(1);
    expect(layers[0].props.src).toBe("old.mp4");
  });
});
