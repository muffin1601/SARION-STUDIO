import type { AssetCategory, IndexedAsset } from "./AssetMetadata";

export interface SearchOptions {
  category?: AssetCategory;
  limit?: number;
}

export interface SearchResult {
  asset: IndexedAsset;
  score: number;
}

function normalize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

/** Cheap Levenshtein distance — fine at this vocabulary size (tags/keywords, not full-text). */
function levenshtein(a: string, b: string): number {
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[a.length][b.length];
}

function tokenScore(queryToken: string, target: string): number {
  const normTarget = normalize(target);
  if (normTarget === queryToken) return 100;
  if (normTarget.includes(queryToken)) return 70;
  if (queryToken.includes(normTarget) && normTarget.length > 1) return 55;

  const dist = levenshtein(queryToken, normTarget);
  const maxLen = Math.max(queryToken.length, normTarget.length);
  const similarity = 1 - dist / Math.max(maxLen, 1);
  return similarity > 0.6 ? Math.round(similarity * 50) : 0;
}

function scoreAsset(query: string, asset: IndexedAsset): number {
  const queryTokens = normalize(query).split(" ").filter(Boolean);
  if (queryTokens.length === 0) return 0;

  const fields: Array<{ values: string[]; weight: number }> = [
    { values: [asset.name], weight: 1.3 },
    { values: [asset.id], weight: 1.1 },
    { values: asset.tags ?? [], weight: 1.0 },
    { values: asset.keywords ?? [], weight: 0.9 },
    { values: [asset.category], weight: 0.5 },
  ];

  let total = 0;
  for (const token of queryTokens) {
    let best = 0;
    for (const field of fields) {
      for (const value of field.values) {
        best = Math.max(best, tokenScore(token, value) * field.weight);
      }
    }
    total += best;
  }

  const priorityBoost = (asset.priority ?? 0) * 0.5;
  return total / queryTokens.length + priorityBoost;
}

/**
 * Fuzzy search across name/id/tags/keywords/category. "chat gpt" matches
 * "ChatGPT" (substring after normalization); "money" ranks Dollar Bill /
 * Price Card via their tags. Pure function over an asset array — no I/O.
 */
export function searchAssets(assets: IndexedAsset[], query: string, options: SearchOptions = {}): SearchResult[] {
  const pool = options.category ? assets.filter((a) => a.category === options.category) : assets;

  const scored = pool
    .map((asset) => ({ asset, score: scoreAsset(query, asset) }))
    .filter((r) => r.score > 20)
    .sort((a, b) => b.score - a.score);

  return options.limit ? scored.slice(0, options.limit) : scored;
}
