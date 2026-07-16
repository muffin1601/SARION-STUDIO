import { groupIntoSentences } from "../engine/generateScenesFromTranscript";
import type { AssetEngine } from "../asset-engine/AssetEngine";
import { detectHook } from "./HookDetector";
import { analyzeEmotion, dominantEmotion } from "./EmotionAnalyzer";
import { extractTopics } from "./TopicAnalyzer";
import { scoreInformationDensity } from "./InformationDensity";
import { classifyNarrativePurpose } from "./NarrativeAnalyzer";
import { detectBeats } from "./BeatDetector";
import { ensureCTA } from "./CTAPlanner";
import { planScene } from "./ScenePlanner";
import { groupIntoActs, pickSceneTemplate } from "./StoryPlanner";
import type { SentenceAnalysis, StoryDocument, StoryEngineInput } from "./types";

/**
 * The Story Engine facade — the ONLY entry point a caller (the CLI, or a
 * future wizard "Generate Story" step) should use. Orchestrates every
 * analyzer/planner into one story.json. Does not import or touch anything in
 * `src/remotion/` — this is pure Node analysis; `adapters/storyToScenes.ts`
 * is the separate, one-way bridge into the existing rendering engine's
 * Scene[] shape.
 */
export function buildStory(input: StoryEngineInput, assetEngine: AssetEngine): StoryDocument {
  const rawSentences = groupIntoSentences(input.transcriptWords);

  const sentences: SentenceAnalysis[] = rawSentences.map((s, index) => {
    const topics = extractTopics(s.text);
    const emotions = analyzeEmotion(s.text);
    return {
      index,
      text: s.text,
      start: s.start,
      end: s.end,
      words: s.words,
      hook: detectHook(s.text),
      emotions,
      dominantEmotion: dominantEmotion(emotions),
      topics,
      informationDensity: scoreInformationDensity(s.text, topics.length),
      narrativePurpose: classifyNarrativePurpose(s.text, index, rawSentences.length),
    };
  });

  let rawBeats = detectBeats(sentences);
  rawBeats = ensureCTA(rawBeats, input.brandName);

  const beats = rawBeats.map((rawBeat, i) => {
    const prevEmotion = i > 0 ? rawBeats[i - 1].dominantEmotion : undefined;
    return planScene(rawBeat, sentences, prevEmotion, assetEngine, input.themeId, input.platform);
  });

  const acts = groupIntoActs(rawBeats);
  const sceneTemplateId = pickSceneTemplate(beats.map((b) => b.purpose));

  const totalDurationSeconds = beats.length ? Math.max(...beats.map((b) => b.end)) : 0;

  return {
    meta: {
      platform: input.platform,
      themeId: input.themeId,
      motionPackId: input.motionPackId,
      sceneTemplateId,
      totalDurationSeconds: Number(totalDurationSeconds.toFixed(2)),
      generatedAt: new Date().toISOString(),
    },
    sentences,
    acts,
    beats,
  };
}
