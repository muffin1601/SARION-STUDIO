import dict from "../presets/emphasisDictionary.json";
import motionPacksJson from "../presets/motionPacks.json";
import type { Layer, MotionPack, Scene, SceneRole, TranscriptSentence, TranscriptWord } from "../types";

const motionPacks = motionPacksJson as MotionPack[];

/** Groups flat word timestamps into sentences on terminal punctuation. */
export function groupIntoSentences(words: TranscriptWord[]): TranscriptSentence[] {
  const sentences: TranscriptSentence[] = [];
  let current: TranscriptWord[] = [];

  for (const w of words) {
    current.push(w);
    if (/[.!?]$/.test(w.word)) {
      sentences.push(toSentence(current));
      current = [];
    }
  }
  if (current.length) sentences.push(toSentence(current));
  return sentences;
}

function toSentence(words: TranscriptWord[]): TranscriptSentence {
  return {
    text: words.map((w) => w.word).join(" "),
    start: words[0].start,
    end: words[words.length - 1].end,
    words,
  };
}

// Heuristic keyword signals per role — extend freely, this is data-driven classification,
// not a hardcoded scene list. Order matters: first matching rule wins.
const ROLE_RULES: Array<{ role: SceneRole; test: (text: string, index: number, total: number) => boolean }> = [
  { role: "hook", test: (_t, i) => i === 0 },
  { role: "cta", test: (_t, i, total) => i === total - 1 },
  {
    role: "comparison",
    test: (t) => /\b(vs|versus|compare|comparison|better|best|worse|worst)\b/i.test(t) && countBrandMentions(t) >= 1,
  },
  { role: "proof", test: (t) => /\b(surprised|shocked|result|turns out|honestly|actually)\b/i.test(t) },
  { role: "demo", test: (t) => /\b(tested|tried|watch|look at|here'?s how|demo|example)\b/i.test(t) },
  { role: "problem", test: (t) => /\b(wasting|problem|mistake|wrong|stop|never|don'?t)\b/i.test(t) },
];

function countBrandMentions(text: string): number {
  const words = text.toLowerCase().split(/\W+/);
  const brands = new Set([...dict.aiTools, ...dict.companies]);
  return words.filter((w) => brands.has(w)).length;
}

function classifyRole(text: string, index: number, total: number): SceneRole {
  for (const rule of ROLE_RULES) {
    if (rule.test(text, index, total)) return rule.role;
  }
  return "explanation";
}

function detectMentionedBrands(text: string): string[] {
  const words = text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/);
  const brands = new Set([...dict.aiTools, ...dict.companies]);
  const found: string[] = [];
  for (const w of words) {
    if (brands.has(w) && !found.includes(w)) found.push(w);
  }
  return found;
}

function toHeadline(text: string): string {
  const stripped = text.replace(/[.,!?]+$/, "");
  const words = stripped.split(/\s+/).filter(Boolean);
  // keep it short and punchy — first 5 significant words, uppercased
  const stopWords = new Set(["a", "an", "the", "is", "are", "and", "but", "for", "with", "so"]);
  const significant = words.filter((w) => !stopWords.has(w.toLowerCase()));
  return (significant.length ? significant : words).slice(0, 5).join(" ").toUpperCase();
}

/** Builds the layers for a scene automatically based on its role and detected entities. */
function buildLayersForRole(role: SceneRole, brands: string[], motionPack: MotionPack): Layer[] {
  const layers: Layer[] = [];

  if (brands.length >= 2 && (role === "comparison" || role === "demo")) {
    layers.push({
      id: "brand-cascade",
      type: "iconCascade",
      props: { brands },
      transform: { y: 15 },
      animation: { enter: motionPack.defaults.logoEnter, idle: motionPack.defaults.cameraIdle },
    });
  } else if (brands.length === 1) {
    layers.push({
      id: "brand-badge",
      type: "logoBadge",
      props: { brand: brands[0] },
      transform: { y: 15 },
      animation: { enter: motionPack.defaults.logoEnter, idle: motionPack.defaults.cameraIdle },
    });
  }

  if (role === "comparison" || role === "proof") {
    layers.push({
      id: "compare-chart",
      type: "chart",
      props: { brands: brands.length ? brands : dict.aiTools.slice(0, 3) },
      transform: { y: 10 },
      animation: { enter: "slideUp" },
    });
  }

  if (role === "cta") {
    layers.push({
      id: "cta-glow-ring",
      type: "shape",
      props: { shape: "ring", expanding: true },
      animation: { enter: motionPack.defaults.logoEnter, idle: motionPack.defaults.cameraIdle },
    });
  }

  return layers;
}

export interface GenerateScenesOptions {
  fps: number;
  motionPackId: string;
  tailPaddingSeconds?: number;
}

/**
 * Turns raw Whisper word timestamps into a fully populated Scene[] — headline,
 * role classification, entity-driven layers, and transition preset — with zero
 * manual timing or per-video special-casing.
 */
export function generateScenesFromTranscript(
  words: TranscriptWord[],
  options: GenerateScenesOptions
): Scene[] {
  const { fps, motionPackId, tailPaddingSeconds = 1 } = options;
  const motionPack = motionPacks.find((m) => m.id === motionPackId) ?? motionPacks[0];
  const sentences = groupIntoSentences(words);
  const toFrame = (sec: number) => Math.round(sec * fps);

  return sentences.map((sentence, i) => {
    const role = classifyRole(sentence.text, i, sentences.length);
    const brands = detectMentionedBrands(sentence.text);
    const startFrame = toFrame(sentence.start);
    const nextStartSec = sentences[i + 1]?.start;
    const endFrame =
      nextStartSec !== undefined ? toFrame(nextStartSec) : toFrame(sentence.end + tailPaddingSeconds);

    const headlineLayer: Layer = {
      id: "headline",
      type: "text",
      props: { text: toHeadline(sentence.text), variant: "headline" },
      animation: { enter: motionPack.defaults.textEnter },
    };

    return {
      id: `scene-${i + 1}`,
      role,
      startFrame,
      durationFrames: Math.max(endFrame - startFrame, toFrame(0.5)),
      voStart: sentence.start,
      voEnd: sentence.end,
      headline: headlineLayer.props.text as string,
      transcriptText: sentence.text,
      transitionInPresetId: motionPack.defaults.sceneTransition,
      layers: [headlineLayer, ...buildLayersForRole(role, brands, motionPack)],
    };
  });
}
