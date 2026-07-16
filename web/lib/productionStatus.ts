import type { ProjectConfig } from "@engine/types";

export interface ProductionStep {
  key: string;
  label: string;
  done: boolean;
  warning?: string;
}

export interface AssetCounts {
  ready: number;
  missing: number;
  total: number;
  aiSuggested: number;
}

/** Cross-references story.json's suggested assets against project.config.json's actually
 * resolved layers — the same real signal `DirectorScreen`'s `assetNames` uses, aggregated
 * project-wide. Returns null if there's nothing to check yet (no story/assets data). */
export function computeAssetCounts(
  beats: Array<{ assets: Array<{ assetName: string }> }> | undefined,
  config: ProjectConfig | null
): AssetCounts | null {
  if (!beats) return null;
  const total = beats.reduce((sum, b) => sum + b.assets.length, 0);
  if (total === 0) return { ready: 0, missing: 0, total: 0, aiSuggested: 0 };

  if (!config) return { ready: 0, missing: total, total, aiSuggested: total };

  const resolvedNames = new Set<string>();
  for (const scene of config.scenes) {
    for (const layer of scene.layers) {
      const ref = layer.props?.assetRef as { name?: string; matchedBy?: string } | undefined;
      if (ref?.name) resolvedNames.add(ref.name);
    }
  }

  let ready = 0;
  for (const beat of beats) {
    for (const asset of beat.assets) {
      if (resolvedNames.has(asset.assetName)) ready += 1;
    }
  }

  return { ready, missing: total - ready, total, aiSuggested: total };
}

export interface ProductionSummary {
  steps: ProductionStep[];
  progressPercent: number;
  estimatedMinutesRemaining: number;
  nextActionLabel: string;
}

export function computeProductionSummary(params: {
  hasScript: boolean;
  hasVoice: boolean;
  hasStory: boolean;
  beatCount: number;
  hasDirection: boolean;
  hasConfig: boolean;
  renderCount: number;
  assetCounts: AssetCounts | null;
  unresolvedCritiqueCount: number;
}): ProductionSummary {
  const assetsDone = params.assetCounts !== null && params.assetCounts.missing === 0 && params.assetCounts.total > 0;

  const steps: ProductionStep[] = [
    { key: "topic", label: "Topic", done: true },
    { key: "script", label: "Script", done: params.hasScript },
    { key: "storyboard", label: "Storyboard", done: params.hasStory },
    { key: "scenePlanning", label: "Scene Planning", done: params.hasStory && params.beatCount > 0 },
    { key: "voice", label: "Voice", done: params.hasVoice, warning: params.hasVoice ? undefined : "Voice missing" },
    {
      key: "assets",
      label: "Assets",
      done: assetsDone,
      warning: params.assetCounts && params.assetCounts.missing > 0 ? `${params.assetCounts.missing} assets missing` : undefined,
    },
    { key: "direction", label: "AI Direction Ready", done: params.hasDirection },
    { key: "preview", label: "Preview", done: params.hasConfig },
    { key: "render", label: "Render", done: params.renderCount > 0 },
  ];

  const doneCount = steps.filter((s) => s.done).length;
  const progressPercent = Math.round((doneCount / steps.length) * 100);
  const remaining = steps.length - doneCount;

  let nextActionLabel = "Continue Production";
  if (!params.hasConfig) {
    nextActionLabel = "Continue Production";
  } else if (params.assetCounts && params.assetCounts.missing > 0) {
    nextActionLabel = "Upload Missing Assets";
  } else if (params.unresolvedCritiqueCount > 0) {
    nextActionLabel = "Review AI Suggestions";
  } else if (params.renderCount === 0) {
    nextActionLabel = "Render Video";
  } else {
    nextActionLabel = "View Renders";
  }

  return { steps, progressPercent, estimatedMinutesRemaining: Math.max(0, remaining) * 1.5, nextActionLabel };
}
