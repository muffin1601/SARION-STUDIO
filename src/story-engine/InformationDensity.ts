/**
 * Scores how much "information" a sentence packs in (0-1) — numbers, money,
 * named entities, clause count, word count. High-density sentences (a
 * statistic-laden comparison) get more screen time and a slower pace than
 * a short emotional beat; PacingEngine and RetentionEngine both read this.
 */
export function scoreInformationDensity(text: string, topicsCount: number): number {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return 0;

  const numberMatches = (text.match(/\d/g) ?? []).length;
  const clauseBreaks = (text.match(/[,;:]/g) ?? []).length;

  // normalize each signal to a comparable 0-1 range, then average
  const wordDensity = Math.min(1, words.length / 20); // 20+ words = maxed out
  const numberDensity = Math.min(1, numberMatches / 6);
  const clauseDensity = Math.min(1, clauseBreaks / 3);
  const topicDensity = Math.min(1, topicsCount / 4);

  return Number(((wordDensity + numberDensity + clauseDensity + topicDensity) / 4).toFixed(3));
}
