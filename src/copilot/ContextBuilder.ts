import type { ProjectConfig } from "../types";
import type { CopilotContext } from "./types";

/** Everything ContextBuilder needs, injected rather than imported — keeps src/copilot/
 * free of `fs`/engineBridge dependencies (matches motion-engine/director's own "pure
 * function of its inputs" convention) while still building context from REAL data;
 * the web route (the only real caller) passes in actual `readProjectConfig`/`readDirection`
 * results, never fabricated placeholders. */
export interface ContextSources {
  config: ProjectConfig;
  selectedSceneId: string | null;
  selectedLayerId: string | null;
  story: { beatCount: number; totalDurationSeconds: number } | null;
  direction: { scores: Record<string, number>; qualityGatePassed: boolean; critique: Array<{ message: string }> } | null;
  assetCategories: string[];
  themeColors: Record<string, string> | null;
  conversation: Array<{ role: "user" | "assistant"; content: string }>;
}

export function buildCopilotContext(sources: ContextSources): CopilotContext {
  const { config } = sources;

  return {
    project: {
      id: config.meta.id,
      name: config.meta.name,
      format: config.meta.format,
      aspectRatio: config.meta.aspectRatio,
      fps: config.meta.fps,
      themeId: config.meta.themeId,
      motionPackId: config.meta.motionPackId,
      captionStyleId: config.meta.captionStyleId,
    },
    selection: { sceneId: sources.selectedSceneId, layerId: sources.selectedLayerId },
    scenes: config.scenes.map((scene) => ({
      id: scene.id,
      role: scene.role,
      headline: scene.headline,
      durationFrames: scene.durationFrames,
      startFrame: scene.startFrame,
      hasMotionDirective: !!scene.motionDirective,
      layerCount: scene.layers.length,
      visible: scene.visible !== false,
      locked: scene.locked === true,
    })),
    story: sources.story,
    director: sources.direction
      ? {
          scores: sources.direction.scores,
          qualityGatePassed: sources.direction.qualityGatePassed,
          topCritique: sources.direction.critique.slice(0, 5).map((c) => c.message),
        }
      : null,
    assetCategories: sources.assetCategories,
    theme: sources.themeColors ? { id: config.meta.themeId, colors: sources.themeColors } : null,
    conversation: sources.conversation,
  };
}
