import type { RawBeat } from "./BeatDetector";

export type CTAType = "subscribe" | "comment" | "like" | "visit_website" | "download" | "newsletter" | "book_demo" | "brand";

const CTA_KEYWORD_RULES: Array<{ type: CTAType; test: RegExp }> = [
  { type: "comment", test: /\bcomment\b/i },
  { type: "like", test: /\blike\b/i },
  { type: "visit_website", test: /\b(visit|website|link in)\b/i },
  { type: "download", test: /\bdownload\b/i },
  { type: "newsletter", test: /\b(newsletter|email list|sign up)\b/i },
  { type: "book_demo", test: /\b(book a demo|book demo|schedule a call)\b/i },
  { type: "subscribe", test: /\b(subscribe|follow)\b/i },
];

export function classifyCTAType(text: string): CTAType {
  for (const rule of CTA_KEYWORD_RULES) {
    if (rule.test.test(text)) return rule.type;
  }
  return "subscribe";
}

/**
 * Guarantees the story always ends on a CTA — the mission's "generate CTA
 * scenes automatically" requirement. If NarrativeAnalyzer/BeatDetector
 * already produced a beat whose purpose is "cta" (the common case, since a
 * script's closing line usually already asks for the follow), this is a
 * no-op. Only scripts that genuinely never ask for anything get a synthetic
 * CTA beat appended, so a real Story Engine consumer is never left without
 * an ending.
 */
export function ensureCTA(beats: RawBeat[], brandName: string | undefined): RawBeat[] {
  const last = beats[beats.length - 1];
  if (last && last.purpose === "cta") return beats;

  const brand = brandName ?? "us";
  const synthetic: RawBeat = {
    id: `beat-${beats.length + 1}`,
    purpose: "cta",
    sentenceIndexes: [],
    start: last ? last.end : 0,
    end: last ? last.end + 2.5 : 2.5,
    dominantEmotion: "confidence",
    intensity: 0.6,
    headline: `SUBSCRIBE ${brand.toUpperCase()}`,
  };

  return [...beats, synthetic];
}
