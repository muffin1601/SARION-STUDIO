import type { StoryDocument } from "../story-engine/types";
import type { DirectionDocument, DirectorModeId } from "../director/types";
import type { VisualMemoryDocument } from "../visual-memory/types";
import type { CopilotSettings } from "../copilot/types";
import { generateShotsForBeat, type ShotPlannerBeatInput } from "../shot-planner/ShotPlanner";
import { reconcileShotList } from "./Cinematographer";
import { dressShotList } from "./ArtDirector";
import { expectedCoverage } from "../shot-planner/CoveragePlanner";
import { optimizeIfNeeded } from "../shot-planner/ShotOptimizer";
import { sequenceShots, type SequencedShot } from "../shot-planner/ShotSequencer";
import { buildColorScript, phaseForBeatTime } from "../color-script/ColorScriptEngine";
import { directLighting } from "./LightingDirector";
import { decideShotSource, type ShotReuseQuery } from "../visual-memory/ShotDecisionEngine";
import { findCharacterByName } from "../character-engine/CharacterLibrary";
import { findEnvironmentByName } from "../environment-engine/EnvironmentLibrary";
import { buildShotPrompt, type ShotPromptProjectMeta } from "../prompt-engine/PromptEngine";
import { checkContinuity, type ShotWithLighting } from "../continuity-engine/ContinuityEngine";
import { buildProductionReport } from "./ProductionReviewEngine";
import type { ProductionBlueprint, ProductionShot } from "./types";
import type { Shot } from "../shot-planner/types";

export interface ProductionMeta {
  fps: number;
  aspectRatio: string;
  resolution: string;
  directorModeId: DirectorModeId;
  colorPalette: string[];
  stylePreset: string;
}

/**
 * Phase 3's orchestrator. Takes the ALREADY-COMPUTED `story.json`/`direction.json` (Phase 1's
 * `direct()` — never re-invoked here, since re-running the whole Director pipeline a second
 * time would be wasteful and could disagree with the direction already on disk) plus Visual
 * Memory, and builds the full shot-level production blueprint on top of it: per-beat shots,
 * lighting, color script, reuse decisions, structured prompts, continuity findings, and the
 * production report.
 */
export async function buildProductionBlueprint(
  story: StoryDocument,
  direction: DirectionDocument,
  visualMemory: VisualMemoryDocument,
  meta: ProductionMeta,
  settings: Pick<CopilotSettings, "model" | "temperature" | "maxOutputTokens">,
  apiKey: string | undefined
): Promise<ProductionBlueprint> {
  const colorScript = buildColorScript(story.acts, meta.directorModeId);
  const knownCharacterNames = visualMemory.characters.map((c) => c.name);
  const knownEnvironmentNames = visualMemory.environments.map((e) => e.name);

  const shotsByBeat: Record<string, ProductionShot[]> = {};
  const allShots: Shot[] = [];
  const allContinuityInput: ShotWithLighting[] = [];
  const decisions: import("../visual-memory/ShotDecisionEngine").ShotDecision[] = [];

  for (const beat of story.beats) {
    const beatDirection = direction.beats.find((d) => d.beatId === beat.id);
    const input: ShotPlannerBeatInput = {
      beatId: beat.id,
      headline: beat.headline,
      purpose: beat.purpose,
      dominantEmotion: beat.dominantEmotion,
      pace: beat.pace,
      start: beat.start,
      end: beat.end,
      knownCharacterNames,
      knownEnvironmentNames,
    };

    let rawShots = await generateShotsForBeat(input, settings, apiKey);
    rawShots = reconcileShotList(rawShots);
    rawShots = dressShotList(rawShots, visualMemory.environments, visualMemory.props);
    const { expectedPool } = expectedCoverage(beat.purpose, beat.dominantEmotion, beat.pace);
    rawShots = optimizeIfNeeded(rawShots, expectedPool);

    const beatDurationFrames = Math.max(Math.round((beat.end - beat.start) * meta.fps), Math.round(0.5 * meta.fps));
    const sequenced: SequencedShot[] = sequenceShots(rawShots, beatDurationFrames);

    const colorPhase = phaseForBeatTime(colorScript, story.acts, beat.start);
    const lighting = directLighting(meta.directorModeId, colorPhase);

    const productionShots: ProductionShot[] = sequenced.map((shot) => {
      const characterIds = shot.characterNames.map((n) => findCharacterByName(visualMemory.characters, n)?.id).filter((id): id is string => !!id);
      const environment = shot.environmentName ? findEnvironmentByName(visualMemory.environments, shot.environmentName) ?? null : null;
      const propIds: string[] = []; // resolved at persistence time once prop ids are known — kept empty here, names carried on the shot itself

      const query: ShotReuseQuery = { characterIds, environmentId: environment?.id ?? null, propIds, shotType: shot.shotType, lighting };
      const decision = decideShotSource(query, visualMemory);
      decisions.push(decision);

      const prompt = buildShotPrompt(
        shot,
        visualMemory.characters.filter((c) => characterIds.includes(c.id)),
        environment,
        lighting,
        colorPhase,
        { aspectRatio: meta.aspectRatio, fps: meta.fps, resolution: meta.resolution, colorPalette: meta.colorPalette, stylePreset: meta.stylePreset } as ShotPromptProjectMeta
      );

      const withLighting: ProductionShot = { ...shot, lighting, prompt, decision };
      allContinuityInput.push(withLighting);
      allShots.push(shot);
      return withLighting;
    });

    shotsByBeat[beat.id] = productionShots;
  }

  const continuityFindings = checkContinuity(allContinuityInput, knownCharacterNames);
  const transitionIds = story.beats.map((b) => b.transitionInPresetId);

  const report = buildProductionReport(
    direction.scores,
    direction.attentionCurve,
    allShots,
    continuityFindings,
    decisions,
    knownEnvironmentNames.length + knownCharacterNames.length,
    0,
    transitionIds
  );

  return {
    generatedAt: new Date().toISOString(),
    direction,
    colorScript,
    shotsByBeat,
    continuityFindings,
    report,
  };
}
