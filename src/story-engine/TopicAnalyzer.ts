import { classifyEmphasis } from "../engine/emphasis";

/**
 * Extracts the topics/entities a sentence is "about" — reuses the existing
 * emphasis engine (money/number/ai_tool/company/keyword classification)
 * rather than duplicating a second dictionary. This is deliberately the same
 * vocabulary VisualSuggestionEngine and the caption engine already use, so a
 * topic detected here is guaranteed to be something the Asset Engine can
 * plausibly resolve.
 */
export function extractTopics(text: string): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const topics: string[] = [];

  for (const word of words) {
    const match = classifyEmphasis(word);
    if (match) {
      const clean = match.word.replace(/[^\w$.%-]/g, "");
      if (clean && !topics.includes(clean)) topics.push(clean);
    }
  }

  return topics;
}
