import type { GenerationResult } from "./types";

export interface GenerationHistoryEntry extends GenerationResult {
  attempt: number;
  score: number;
}

export type GenerationHistoryDocument = GenerationHistoryEntry[];

export function appendHistory(doc: GenerationHistoryDocument, entry: GenerationHistoryEntry): GenerationHistoryDocument {
  return [...doc, entry];
}

export interface HistorySummary {
  total: number;
  succeeded: number;
  failed: number;
  cacheHits: number;
  cacheMisses: number;
  totalRetries: number;
}

export function summarizeHistory(doc: GenerationHistoryDocument): HistorySummary {
  return {
    total: doc.length,
    succeeded: doc.filter((e) => e.status === "ok").length,
    failed: doc.filter((e) => e.status !== "ok").length,
    cacheHits: doc.filter((e) => e.fromCache).length,
    cacheMisses: doc.filter((e) => !e.fromCache).length,
    totalRetries: doc.reduce((sum, e) => sum + Math.max(0, e.attempt - 1), 0),
  };
}
