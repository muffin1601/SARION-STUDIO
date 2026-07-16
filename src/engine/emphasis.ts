import dict from "../presets/emphasisDictionary.json";
import type { EmphasisCategory, EmphasisMatch } from "../types";

const moneyRe = new RegExp(dict.moneyRegex);
const numberRe = new RegExp(dict.numberRegex);

function clean(word: string): string {
  return word.toLowerCase().replace(/[^a-z0-9$.%]/g, "");
}

/**
 * Classifies a single transcript word for emphasis. Pure function, no scene
 * or brand-specific special-casing — driven entirely by presets/emphasisDictionary.json.
 */
export function classifyEmphasis(word: string): EmphasisMatch | null {
  const raw = word.trim();
  if (moneyRe.test(raw)) return { word: raw, category: "money" };

  const key = clean(raw);
  if (!key) return null;

  if (dict.aiTools.includes(key)) return { word: raw, category: "ai_tool" };
  if (dict.companies.includes(key)) return { word: raw, category: "company" };
  if (dict.keywords.includes(key)) return { word: raw, category: "keyword" };
  if (numberRe.test(raw) && /\d/.test(raw)) return { word: raw, category: "number" };

  return null;
}

export function isEmphasisCategory(word: string, categories?: EmphasisCategory[]): boolean {
  const match = classifyEmphasis(word);
  if (!match) return false;
  if (!categories || categories.length === 0) return true;
  return categories.includes(match.category);
}
