import type { ProjectConfig } from "@engine/types";

export interface CreatorScore {
  overall: number;
  hook: number;
  retention: number;
  motion: number;
  story: number;
  cta: number;
  visualEnergy: number;
  readability: number;
  pacing: number;
  audio: number;
}

interface QualityScores {
  overall: number;
  hook: number;
  retention: number;
  motionQuality: number;
  storyQuality: number;
  ctaStrength: number;
}
interface StoryBeat {
  start: number;
  end: number;
  intensity: number;
  headline: string;
}
interface DirectionBeat {
  audioEmphasis: "silence" | "normal" | "swell" | "impact";
}

function clamp(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

const AVG_READING_WPS = 2.5;

/**
 * Extends (never replaces) the real `QualityScores` the AI Director already computes —
 * `hook`/`retention`/`motion`/`story`/`cta`/`overall` pass through untouched. `visualEnergy`/
 * `readability`/`pacing`/`audio` are new scores computed here from real per-scene data,
 * never fabricated.
 */
export function computeCreatorScore(scores: QualityScores, storyBeats: StoryBeat[], directionBeats: DirectionBeat[] | undefined, config: ProjectConfig | null): CreatorScore {
  const visualEnergy = storyBeats.length
    ? clamp((storyBeats.reduce((sum, b) => sum + b.intensity, 0) / storyBeats.length) * 100)
    : 50;

  const readingRatios = storyBeats.map((b) => {
    const duration = b.end - b.start;
    if (duration <= 0) return 1;
    const wordCount = b.headline.split(/\s+/).filter(Boolean).length;
    return wordCount / AVG_READING_WPS / duration;
  });
  const avgReadingRatio = readingRatios.length ? readingRatios.reduce((a, b) => a + b, 0) / readingRatios.length : 0.5;
  const readability = clamp(100 - Math.max(0, avgReadingRatio - 0.6) * 120);

  const durations = storyBeats.map((b) => b.end - b.start);
  const mean = durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : 0;
  const variance = durations.length && mean > 0 ? durations.reduce((sum, d) => sum + (d - mean) ** 2, 0) / durations.length : 0;
  const coefficientOfVariation = mean > 0 ? Math.sqrt(variance) / mean : 0;
  const pacing = clamp(100 - coefficientOfVariation * 80);

  let audio = 40; // baseline: voiceover always exists once a project reaches this stage
  if (config?.audio.musicFile) audio += 25;
  if (config && config.audio.sfxCues.length > 0) audio += 15;
  const emphasisVariety = directionBeats ? new Set(directionBeats.map((b) => b.audioEmphasis)).size : 0;
  audio += Math.min(20, emphasisVariety * 7);
  audio = clamp(audio);

  return {
    overall: scores.overall,
    hook: scores.hook,
    retention: scores.retention,
    motion: scores.motionQuality,
    story: scores.storyQuality,
    cta: scores.ctaStrength,
    visualEnergy,
    readability,
    pacing,
    audio,
  };
}
