import emotionLexicon from "./lexicons/emotionLexicon.json";
import type { Emotion, EmotionScore } from "./types";

type LexiconMap = Record<Emotion, string[]>;
const LEXICON = emotionLexicon as unknown as LexiconMap;
const EMOTIONS = Object.keys(LEXICON) as Emotion[];

function normalize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9%$\s]/g, " ");
}

/**
 * Scores a sentence across all 9 target emotions (curiosity/excitement/fear/
 * urgency/trust/authority/relief/surprise/confidence) via lexicon matching,
 * normalized to sum to 1 across the emotions that fired (or "neutral" at
 * intensity 1 if none did). Keyword-based, not a trained classifier — matches
 * the rest of this codebase's heuristic-engine style (see engine/emphasis.ts).
 */
export function analyzeEmotion(text: string): EmotionScore[] {
  const norm = normalize(text);
  const raw: Record<string, number> = {};

  for (const emotion of EMOTIONS) {
    let count = 0;
    for (const phrase of LEXICON[emotion]) {
      if (norm.includes(phrase)) count += 1;
    }
    if (count > 0) raw[emotion] = count;
  }

  const total = Object.values(raw).reduce((a, b) => a + b, 0);
  if (total === 0) {
    return [{ emotion: "neutral", intensity: 1 }];
  }

  return Object.entries(raw)
    .map(([emotion, count]) => ({ emotion: emotion as Emotion, intensity: Math.min(1, count / total) }))
    .sort((a, b) => b.intensity - a.intensity);
}

export function dominantEmotion(scores: EmotionScore[]): Emotion {
  return scores[0]?.emotion ?? "neutral";
}
