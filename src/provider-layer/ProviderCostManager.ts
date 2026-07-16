import type { UnifiedAsset } from "./types";

export interface CostSummary {
  providerId: string;
  totalCost: number;
  assetCount: number;
}

export function summarizeCostByProvider(assets: UnifiedAsset[]): CostSummary[] {
  const byProvider = new Map<string, UnifiedAsset[]>();
  for (const asset of assets) {
    const list = byProvider.get(asset.provider) ?? [];
    list.push(asset);
    byProvider.set(asset.provider, list);
  }
  return [...byProvider.entries()].map(([providerId, list]) => ({
    providerId,
    totalCost: list.reduce((sum, a) => sum + a.cost, 0),
    assetCount: list.length,
  }));
}

export interface BudgetCheck {
  withinBudget: boolean;
  totalCost: number;
  budget: number;
  remainingBudget: number;
}

/** Real check against a caller-supplied budget — this module never invents a default budget;
 * `StudioSettings`/the caller decides what the number is. */
export function checkBudget(assets: UnifiedAsset[], budget: number): BudgetCheck {
  const totalCost = assets.reduce((sum, a) => sum + a.cost, 0);
  return { withinBudget: totalCost <= budget, totalCost, budget, remainingBudget: Math.max(0, budget - totalCost) };
}
