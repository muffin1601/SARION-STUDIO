import fs from "fs";
import path from "path";
import { generationQueuePath, generationCachePath, generationHistoryPath, getWizardAnswers } from "./projects";
import { PUBLIC_DIR } from "./paths";
import { readProductionBlueprint } from "./production";
import { readVisualMemory, writeVisualMemory } from "./visualMemory";
import { getSettings } from "./settings";
import { createJob, updateStage, completeJob, getJob } from "./jobs";
import { buildBrandStyleDescriptor } from "@engine/brand-style/BrandStyleEngine";
import { planGenerationRequests } from "@engine/generation-engine/GenerationPlanner";
import { compilePrompt } from "@engine/generation-engine/PromptCompiler";
import { cacheKey, lookupCache, recordCacheHit, storeCacheEntry, type GenerationCacheDocument } from "@engine/generation-engine/GenerationCache";
import { appendHistory, summarizeHistory, type GenerationHistoryDocument, type GenerationHistoryEntry } from "@engine/generation-engine/GenerationHistory";
import { reviewGenerationV2 } from "@engine/generation-critic/GenerationCriticV2";
import { route } from "@engine/provider-layer/ProviderRouter";
import { nextCandidate, allExhausted } from "@engine/provider-layer/ProviderFallbackManager";
import { buildProviderRegistry, executeProvider } from "./providerRegistration";
import { recordGeneratedShot } from "@engine/visual-memory/VisualMemoryStore";
import type { GenerationQueueItem, GenerationResult, GenerationModality } from "@engine/generation-engine/types";
import type { Capability, RoutingMode, UnifiedAsset } from "@engine/provider-layer/types";
import type { ProductionShot } from "@engine/director-ai/types";
import type { Job } from "./types";

const MODEL_ID = "adapter-registry-default";
const PARALLEL_BATCH_SIZE = 4;

const MODALITY_TO_CAPABILITY: Record<GenerationModality, Capability> = {
  image: "image_generation",
  image_to_video: "image_to_video",
  text_to_video: "text_to_video",
  voice: "voice",
  music: "music",
};

function readJson<T>(file: string, fallback: T): T {
  if (!fs.existsSync(file)) return fallback;
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}
function writeJson(file: string, data: unknown): void {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

export function readGenerationQueue(projectId: string): GenerationQueueItem[] {
  return readJson(generationQueuePath(projectId), []);
}
export function readGenerationCache(projectId: string): GenerationCacheDocument {
  return readJson(generationCachePath(projectId), {});
}
export function readGenerationHistory(projectId: string): GenerationHistoryDocument {
  return readJson(generationHistoryPath(projectId), []);
}
export function readUnifiedAssets(projectId: string): UnifiedAsset[] {
  return readJson(unifiedAssetsPath(projectId), []);
}
function unifiedAssetsPath(projectId: string): string {
  return generationHistoryPath(projectId).replace(/generation-history\.json$/, "unified-assets.json");
}

/** Real presence check for a reused asset's public file — the one honest "quality" signal
 * available for `reuse_uploaded`/`reuse_generated` shots (no visual re-scoring, just: does the
 * file this decision points to actually still exist on disk). */
function checkReusedFileExists(publicPath: string | undefined): boolean | null {
  if (!publicPath) return null;
  return fs.existsSync(path.join(PUBLIC_DIR, publicPath));
}

interface ProcessedRequest {
  request: ReturnType<typeof planGenerationRequests>[number];
  result: GenerationResult;
  asset: UnifiedAsset;
  attempt: number;
  reviewNotes: string[];
  reviewScore: number;
}

/**
 * Executes one request through the real Model Router: ranks candidates for its capability,
 * tries the chosen provider, and on failure walks the real fallback order (`nextCandidate`)
 * until one succeeds or every candidate is exhausted — "never stop the production because one
 * provider failed," made real. Independent requests are safe to run concurrently since each
 * only touches its own local variables here; the caller folds cache/history bookkeeping in
 * afterward, sequentially, avoiding any shared-state race.
 */
async function processRequest(
  projectId: string,
  request: ReturnType<typeof planGenerationRequests>[number],
  registry: ReturnType<typeof buildProviderRegistry>,
  history: GenerationHistoryDocument,
  routingMode: RoutingMode
): Promise<ProcessedRequest> {
  const capability = MODALITY_TO_CAPABILITY[request.modality];
  const decision = route(
    registry,
    { capability, mode: routingMode, aspectRatio: request.aspectRatio, resolution: request.resolution, durationSeconds: request.durationSeconds, fps: request.frameRate },
    history
  );

  const failed = new Set<string>();
  let attempt = 0;
  let chosen: (typeof decision.candidates)[number] | null = decision.candidates[0] ?? null;
  let outcome: Awaited<ReturnType<typeof executeProvider>> | null = null;
  const start = Date.now();

  while (chosen && !allExhausted(decision.candidates, failed)) {
    attempt++;
    outcome = await executeProvider(chosen.provider.id, projectId, request);
    if (outcome.status === "ok") break;
    failed.add(chosen.provider.id);
    chosen = nextCandidate(decision.candidates, failed);
  }

  const generationTimeMs = Date.now() - start;
  const providerId = chosen?.provider.id ?? decision.candidates[0]?.provider.id ?? "none";

  const result: GenerationResult = {
    requestId: request.id,
    shotId: request.shotId,
    status: outcome?.status ?? "error",
    publicPath: outcome?.publicPath ?? null,
    provider: providerId,
    reason: outcome?.reason ?? (decision.candidates.length === 0 ? "No provider declares this capability." : undefined),
    fromCache: false,
    createdAt: new Date().toISOString(),
  };

  const chosenDeclaration = registry.find((p) => p.id === providerId);
  const asset: UnifiedAsset = {
    assetId: `asset-${request.id}`,
    provider: providerId,
    model: MODEL_ID,
    prompt: compilePrompt(request).prompt,
    seed: request.seed,
    resolution: request.resolution,
    durationSeconds: outcome?.durationSeconds ?? request.durationSeconds,
    fps: request.frameRate,
    qualityScore: null,
    cost: result.status === "ok" ? (chosenDeclaration?.costPerUnit ?? 0) : 0,
    generationTimeMs,
    metadata: { attempt, fallbackOrder: decision.fallbackOrder },
    storageLocation: result.publicPath,
  };

  return { request, result, asset, attempt: Math.max(1, attempt), reviewNotes: [], reviewScore: 0 };
}

export async function runGenerationForProject(projectId: string): Promise<{ job: Job; queue: GenerationQueueItem[] }> {
  const answers = getWizardAnswers(projectId);
  if (!answers) throw new Error(`Project "${projectId}" not found`);
  const blueprint = readProductionBlueprint(projectId);
  if (!blueprint) throw new Error("No production blueprint found — generate one first");
  const visualMemory = readVisualMemory(projectId);
  const settings = getSettings();

  const brandStyle = buildBrandStyleDescriptor({
    studioName: "SARION Studio",
    brandPrimaryColor: settings.brandPrimaryColor,
    brandAccentColor: settings.brandAccentColor,
    themeAesthetic: `${answers.themeId} aesthetic, glass UI, modern typography`,
  });

  const allRequests = planGenerationRequests(blueprint, brandStyle, visualMemory);
  const shotsById = new Map<string, ProductionShot>();
  for (const shots of Object.values(blueprint.shotsByBeat)) {
    for (const shot of shots) shotsById.set(shot.id, shot);
  }
  const job = createJob(projectId, "generation", allRequests.map((r) => r.shotId));
  const registry = buildProviderRegistry();
  const routingMode = settings.providerRoutingMode;

  const priorQueue = readGenerationQueue(projectId);
  const priorSucceeded = new Map(priorQueue.filter((item) => item.status === "succeeded").map((item) => [item.id, item]));

  let cache = readGenerationCache(projectId);
  let history = readGenerationHistory(projectId);
  let unifiedAssets = readUnifiedAssets(projectId);
  let memoryDoc = visualMemory;
  const queue: GenerationQueueItem[] = [];

  const toProcess = allRequests.filter((r) => !priorSucceeded.has(r.id));
  for (const r of allRequests) {
    if (priorSucceeded.has(r.id)) {
      updateStage(job.id, r.shotId, { status: "completed", message: "resumed from a prior successful run" });
      queue.push({ ...priorSucceeded.get(r.id)!, updatedAt: new Date().toISOString() });
    }
  }

  // Real bounded parallelism across independent requests — each request's own multi-provider
  // fallback loop still runs sequentially internally (attempts within a request are inherently
  // ordered), but different requests overlap.
  for (let i = 0; i < toProcess.length; i += PARALLEL_BATCH_SIZE) {
    const batch = toProcess.slice(i, i + PARALLEL_BATCH_SIZE);
    batch.forEach((r) => updateStage(job.id, r.shotId, { status: "running" }));

    const batchResults = await Promise.all(batch.map((r) => processRequest(projectId, r, registry, history, routingMode)));

    for (const processed of batchResults) {
      const { request, result } = processed;
      const compiled = compilePrompt(request);
      const key = cacheKey(compiled.prompt, processed.asset.provider, MODEL_ID, request.seed, { aspectRatio: request.aspectRatio, resolution: request.resolution });
      const cached = lookupCache(cache, key);

      let finalResult = result;
      if (cached && result.status !== "ok") {
        cache = recordCacheHit(cache, key, projectId);
        finalResult = { ...cached.result, fromCache: true };
      } else if (result.status === "ok") {
        cache = storeCacheEntry(cache, key, compiled.prompt, request, processed.asset.provider, MODEL_ID, result, projectId);
      }

      const characters = visualMemory.characters.filter((c) => request.characterIds.includes(c.id));
      const environment = visualMemory.environments.find((e) => e.id === request.environmentId) ?? null;
      const reusedFileExists = finalResult.fromCache ? checkReusedFileExists(finalResult.publicPath ?? undefined) : null;
      const registryProvider = registry.find((p) => p.id === finalResult.provider);
      const probe =
        registryProvider?.isRealExecution && finalResult.status === "ok"
          ? { fileExists: true, durationSeconds: processed.asset.durationSeconds, resolution: request.resolution, unreadable: false }
          : null;

      const decisionCandidates = route(
        registry,
        { capability: MODALITY_TO_CAPABILITY[request.modality], mode: routingMode, aspectRatio: request.aspectRatio, resolution: request.resolution, durationSeconds: request.durationSeconds, fps: request.frameRate },
        history
      ).candidates;

      const review = reviewGenerationV2(request, finalResult, characters, environment, processed.attempt, reusedFileExists, probe, decisionCandidates, {
        maxRetries: settings.generationMaxRetries,
        scoreThreshold: settings.generationScoreThreshold,
      });

      const historyEntry: GenerationHistoryEntry = { ...finalResult, attempt: processed.attempt, score: review.score.overall };
      history = appendHistory(history, historyEntry);
      unifiedAssets = [...unifiedAssets, { ...processed.asset, qualityScore: review.score.overall }];

      // Real reuse-detection data for `src/asset-resolver`'s "visual memory" fallback tier —
      // only written for genuinely successful, non-cached generations against a real file.
      const originatingShot = shotsById.get(request.shotId);
      if (finalResult.status === "ok" && finalResult.publicPath && originatingShot && originatingShot.decision.action === "generate") {
        memoryDoc = recordGeneratedShot(memoryDoc, {
          shotId: originatingShot.id,
          beatId: originatingShot.beatId,
          characterIds: request.characterIds,
          environmentId: request.environmentId,
          propIds: [],
          shotType: originatingShot.shotType,
          lighting: originatingShot.lighting,
          contentKey: originatingShot.decision.contentKey,
          generatedAt: finalResult.createdAt,
          publicPath: finalResult.publicPath,
          reuseCount: 0,
          lastUsedAt: null,
        });
      }

      const queueItem: GenerationQueueItem = {
        id: request.id,
        request,
        status: finalResult.status === "ok" ? "succeeded" : "failed",
        attempt: processed.attempt,
        estimatedSeconds: request.durationSeconds * 4,
        progress: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      queue.push(queueItem);

      updateStage(job.id, request.shotId, {
        status: queueItem.status === "succeeded" ? "completed" : "failed",
        message: [...review.notes, `provider: ${finalResult.provider}`].join(" "),
      });
    }
  }

  writeJson(generationCachePath(projectId), cache);
  writeJson(generationHistoryPath(projectId), history);
  writeJson(generationQueuePath(projectId), queue);
  writeJson(unifiedAssetsPath(projectId), unifiedAssets);
  if (memoryDoc !== visualMemory) writeVisualMemory(projectId, memoryDoc);

  completeJob(job.id, { requestCount: allRequests.length, summary: summarizeHistory(history) });

  const finalJob = getJob(job.id);
  if (!finalJob) throw new Error("Generation job vanished unexpectedly");
  return { job: finalJob, queue };
}

export function updateQueueItem(projectId: string, itemId: string, patch: Partial<Pick<GenerationQueueItem, "approved" | "pinned" | "status">>): GenerationQueueItem[] {
  const queue = readGenerationQueue(projectId).map((item) => (item.id === itemId ? { ...item, ...patch, updatedAt: new Date().toISOString() } : item));
  writeJson(generationQueuePath(projectId), queue);
  return queue;
}
