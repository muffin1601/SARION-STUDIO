import hookPatternsJson from "./lexicons/hookPatterns.json";
import type { HookType } from "./types";

interface HookRule {
  type: HookType;
  pattern: string;
  weight: number;
}

const RULES = hookPatternsJson as HookRule[];

/**
 * Detects which "hook archetype" a sentence uses (question, bold claim,
 * statistic, warning, contrarian, mistake, secret, top list, comparison).
 * Every sentence gets scored — HookDetector doesn't assume only sentence 0
 * can be a hook, since re-hooks mid-video are a real retention technique;
 * StoryPlanner decides which one anchors the opening beat.
 */
export function detectHook(text: string): { type: HookType; confidence: number } {
  let best: { type: HookType; confidence: number } = { type: "none", confidence: 0 };

  for (const rule of RULES) {
    const re = new RegExp(rule.pattern, "i");
    if (re.test(text)) {
      if (rule.weight > best.confidence) {
        best = { type: rule.type, confidence: rule.weight };
      }
    }
  }

  return best;
}
