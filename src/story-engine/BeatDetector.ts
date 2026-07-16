import type { Emotion, HookType, NarrativePurpose, SentenceAnalysis } from "./types";

export interface RawBeat {
  id: string;
  purpose: NarrativePurpose;
  sentenceIndexes: number[];
  start: number;
  end: number;
  dominantEmotion: Emotion;
  intensity: number;
  hook?: { type: HookType; confidence: number };
  headline: string;
}

const PAUSE_GAP_SECONDS = 0.6; // a gap this large signals a natural beat break even mid-purpose

function toHeadline(text: string): string {
  const stripped = text.replace(/[.,!?]+$/, "");
  const stopWords = new Set(["a", "an", "the", "is", "are", "and", "but", "for", "with", "so", "to"]);
  const words = stripped.split(/\s+/).filter((w) => w && !stopWords.has(w.toLowerCase()));
  return (words.length ? words : stripped.split(/\s+/)).slice(0, 6).join(" ").toUpperCase();
}

/**
 * Groups sentence-level analysis into Beats — the unit the mission asks for
 * instead of "Scene 1, Scene 2, Scene 3". A beat is a run of consecutive
 * sentences that share a narrative purpose AND flow without an unnaturally
 * long pause; either a purpose change or a big silence starts a new beat,
 * even if the purpose hasn't changed yet (a long pause is itself a directorial
 * cue that something new is starting).
 */
export function detectBeats(sentences: SentenceAnalysis[]): RawBeat[] {
  if (sentences.length === 0) return [];

  const beats: RawBeat[] = [];
  let current: SentenceAnalysis[] = [sentences[0]];

  const flush = () => {
    if (current.length === 0) return;
    const first = current[0];
    const last = current[current.length - 1];
    // dominant emotion of the beat = the strongest single emotion among its sentences
    const strongest = current.reduce((best, s) => (s.emotions[0]?.intensity ?? 0) > best.emotions[0]?.intensity ? s : best, current[0]);
    const hookSentence = current.find((s) => s.hook.type !== "none");

    beats.push({
      id: `beat-${beats.length + 1}`,
      purpose: first.narrativePurpose,
      sentenceIndexes: current.map((s) => s.index),
      start: first.start,
      end: last.end,
      dominantEmotion: strongest.dominantEmotion,
      intensity: strongest.emotions[0]?.intensity ?? 0,
      hook: hookSentence ? hookSentence.hook : undefined,
      headline: toHeadline(first.text),
    });
    current = [];
  };

  for (let i = 1; i < sentences.length; i++) {
    const prev = sentences[i - 1];
    const sentence = sentences[i];
    const gap = sentence.start - prev.end;
    const purposeChanged = sentence.narrativePurpose !== current[0].narrativePurpose;

    if (purposeChanged || gap >= PAUSE_GAP_SECONDS) {
      flush();
    }
    current.push(sentence);
  }
  flush();

  return beats;
}
