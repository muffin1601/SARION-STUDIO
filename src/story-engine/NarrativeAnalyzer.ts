import type { NarrativePurpose } from "./types";

/**
 * Classifies a sentence's narrative role in the professional-editor sense:
 * HOOK / PROBLEM / WHY / PROOF / DEMO / COMPARISON / RESULT / CTA — richer
 * than the Phase-1 scene roles (hook/problem/explanation/demo/comparison/
 * proof/cta), adding "why" (authority/explanation) as its own beat and
 * treating "result" as a distinct transformation beat rather than folding it
 * into "explanation". Position still matters (a script's first line usually
 * IS the hook) but content wins when it's unambiguous.
 */
const RULES: Array<{ purpose: NarrativePurpose; test: (text: string) => boolean }> = [
  { purpose: "cta", test: (t) => /\b(subscribe|comment|like|follow|visit|download|sign up|book a|newsletter)\b/i.test(t) },
  {
    purpose: "why",
    test: (t) => /\b(because|the reason|here'?s why|that'?s why|due to)\b/i.test(t),
  },
  {
    purpose: "comparison",
    test: (t) => /\b(vs|versus|compare|comparison|better|best|worse|worst)\b/i.test(t),
  },
  {
    purpose: "proof",
    test: (t) => /\b(surprised|shocked|result|turns out|proven|study|data shows|honestly|actually)\b/i.test(t),
  },
  {
    purpose: "result",
    test: (t) => /\b(now|after|as a result|which means|so now|transform(ed)?|changed everything)\b/i.test(t),
  },
  {
    purpose: "demo",
    test: (t) => /\b(tested|tried|watch|look at|here'?s how|demo|example|let me show)\b/i.test(t),
  },
  {
    purpose: "problem",
    test: (t) => /\b(wasting|problem|mistake|wrong|stop|never|don'?t|struggle|frustrat)\b/i.test(t),
  },
];

export function classifyNarrativePurpose(
  text: string,
  index: number,
  total: number
): NarrativePurpose {
  if (index === 0) return "hook";
  if (index === total - 1) return "cta";

  for (const rule of RULES) {
    if (rule.test(text)) return rule.purpose;
  }
  // No keyword rule fired — treat unclassified middle content as explanatory context.
  return "why";
}
