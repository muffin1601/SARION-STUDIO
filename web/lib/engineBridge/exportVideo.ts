import fs from "fs";
import path from "path";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { STUDIO_ROOT, PUBLIC_DIR, projectRendersDir } from "./paths";
import { getWizardAnswers } from "./projects";
import { buildProjectConfig, readDirection, readProjectConfig } from "./buildConfig";
import { updateStage } from "./jobs";
import { logEvent } from "./telemetry";
import { markLatestPatchRendered } from "./patchHistory";
import { generateAssetResolverReport, formatAssetResolverReport, generateGeneratedShotGaps, computeGeneratedAssetSummary } from "./assetResolverReport";
import { getChecklistWithStatus } from "./assetChecklist";
import { readVisualMemory, writeVisualMemory } from "./visualMemory";
import type { Job, RenderRecord } from "./types";

let bundlePromise: Promise<string> | null = null;

/** Bundles the dynamic Remotion entry once and reuses it for every export — the
 * entry itself never changes between projects, only the inputProps do. */
export function getBundleLocation(): Promise<string> {
  if (!bundlePromise) {
    bundlePromise = bundle({
      entryPoint: path.join(STUDIO_ROOT, "web", "composition-root", "index.ts"),
      // Explicit, not inferred: the entry point lives under `web/composition-root/`, one
      // directory below `web/`, but every real per-project asset (voiceover, uploaded
      // assets) lives under `STUDIO_ROOT/public/`, a level ABOVE `web/`. Remotion's default
      // public-folder auto-detection doesn't reliably find that in this layout — verified
      // live: exporting a real project with its voiceover.mp3 physically present on disk
      // still 404'd inside the bundle's own copy of "public". Pointing `publicDir` at the
      // exact, real location removes the ambiguity entirely.
      publicDir: PUBLIC_DIR,
      webpackOverride: (config) => ({
        ...config,
        resolve: {
          ...config.resolve,
          alias: { ...config.resolve?.alias, "@engine": path.join(STUDIO_ROOT, "src") },
        },
      }),
    });
  }
  return bundlePromise;
}

export interface ExportOptions {
  // Constrained to mp4-compatible codecs — vp8/vp9 need a .webm container,
  // which would require branching the output extension; deferred rather
  // than shipping a codec selector that silently produces a broken file.
  codec?: "h264" | "h265";
  watermarkText?: string;
}

/**
 * The real "Step 7: Export" — bundles + renders the ACTUAL, unmodified
 * `GenericComposition` via `@remotion/renderer`'s programmatic API, exactly
 * like `npm run render` does at the CLI, just triggered from a web request
 * and reporting fine-grained progress back through the job store.
 */
export async function runExportPipeline(job: Job, options: ExportOptions = {}): Promise<RenderRecord> {
  const { projectId } = job;
  const answers = getWizardAnswers(projectId);
  if (!answers) throw new Error(`Project "${projectId}" not found`);
  const pipelineStart = Date.now();

  try {
    updateStage(job.id, "build", { status: "running" });
    // Verified live, release-blocking: unconditionally calling `buildProjectConfig` here
    // re-derives project.config.json from story.json and overwrites the file on every
    // export — silently discarding any Timeline/Inspector edit (duration changes, splits,
    // duplicates, reorders, headline edits) that isn't reflected in story.json. Confirmed by
    // editing a scene, exporting, and finding the edit reverted on disk afterward. Read the
    // existing (possibly user-edited) config first — only rebuild from scratch the first
    // time, before a config exists yet. Mirrors the same safe pattern `thumbnail.ts` already
    // uses for the same reason.
    const config = readProjectConfig(projectId) ?? buildProjectConfig(projectId);
    updateStage(job.id, "build", { status: "completed" });

    // The asset pipeline audit: every selected asset must actually be what reaches the
    // composition, at the priority the founder expects (user > pinned > AI exact > AI
    // search > placeholder). Per the "never silently continue" requirement, a single FAILED
    // row — an override that didn't apply, or a selected file that's gone missing — stops the
    // render entirely instead of quietly shipping a placeholder where a real asset was chosen.
    updateStage(job.id, "verify", { status: "running" });
    const assetReport = generateAssetResolverReport(projectId, config);
    fs.mkdirSync(projectRendersDir(projectId), { recursive: true });
    fs.writeFileSync(path.join(projectRendersDir(projectId), "asset-resolver-report.json"), JSON.stringify(assetReport, null, 2));
    fs.writeFileSync(path.join(projectRendersDir(projectId), "asset-resolver-report.txt"), formatAssetResolverReport(assetReport));
    if (!assetReport.allMatch) {
      const failed = assetReport.rows.filter((r) => r.status === "FAILED");
      throw new Error(
        `Asset resolver check failed for ${failed.length} asset(s) — render stopped before any frames were produced. ${failed
          .map((f) => `Scene ${f.sceneIndex + 1} (${f.brand}): ${f.reason}`)
          .join(" ")}`
      );
    }
    // The AI Asset Director's checklist gate: any REQUIRED item the user hasn't uploaded or
    // explicitly skipped blocks export the same way a failed asset-resolver row does — a
    // missing b-roll clip or SFX doesn't show up as a broken render layer (those categories
    // have no LayerType yet), so without this check the export would silently ship an
    // incomplete video instead of stopping before any frames are produced.
    const { missingRequired, status } = getChecklistWithStatus(projectId);
    if (missingRequired.length > 0) {
      const describe = (item: (typeof missingRequired)[number]) => {
        const entry = status[item.id];
        const reason = entry?.status === "uploaded" ? `uploaded but invalid: ${entry.validation?.errors.join("; ")}` : "missing";
        return `Scene ${item.sceneIndex} (${item.name}, ${item.category}) — ${reason}`;
      };
      throw new Error(
        `Asset checklist incomplete — ${missingRequired.length} required asset(s) not resolved. ${missingRequired
          .map(describe)
          .join(" ")} Upload a valid file or mark as skipped in the Assets step.`
      );
    }

    // Phase 5.1: a beat whose blueprint shots are all unresolved (no upload, no usable generated
    // asset at any tier) would otherwise silently render with an empty background — block it the
    // same way a missing required checklist item already does.
    const generatedShotGaps = generateGeneratedShotGaps(projectId, config);
    if (generatedShotGaps.length > 0) {
      throw new Error(
        `${generatedShotGaps.length} beat(s) have planned shots with no resolvable background asset. ${generatedShotGaps
          .map((g) => `${g.beatId}: ${g.reason}`)
          .join(" ")} Upload a background asset, approve a generated shot, or wait for generation to complete.`
      );
    }

    updateStage(job.id, "verify", { status: "completed", message: `${assetReport.rows.length} asset(s) verified` });

    updateStage(job.id, "bundle", { status: "running" });
    const serveUrl = await getBundleLocation();
    updateStage(job.id, "bundle", { status: "completed" });

    updateStage(job.id, "select", { status: "running" });
    const transcriptWords = fs.existsSync(path.join(STUDIO_ROOT, "projects", projectId, "transcript.json"))
      ? JSON.parse(fs.readFileSync(path.join(STUDIO_ROOT, "projects", projectId, "transcript.json"), "utf-8"))
      : [];
    const inputProps = { config, transcriptWords, watermarkText: options.watermarkText };
    const composition = await selectComposition({ serveUrl, id: "dynamic", inputProps });
    updateStage(job.id, "select", { status: "completed" });

    fs.mkdirSync(projectRendersDir(projectId), { recursive: true });
    const timestamp = Date.now();
    const outputPath = path.join(projectRendersDir(projectId), `render-${timestamp}.mp4`);

    updateStage(job.id, "render", { status: "running", progress: 0 });
    const renderStart = Date.now();

    await renderMedia({
      composition,
      serveUrl,
      codec: options.codec ?? "h264",
      outputLocation: outputPath,
      inputProps,
      onProgress: ({ progress }) => {
        updateStage(job.id, "render", { status: "running", progress });
      },
    });

    const exportTimeMs = Date.now() - renderStart;
    updateStage(job.id, "render", { status: "completed", progress: 1 });

    const fileSizeBytes = fs.statSync(outputPath).size;
    const direction = readDirection(projectId);
    const lastScene = config.scenes[config.scenes.length - 1];
    const durationSeconds = lastScene ? (lastScene.startFrame + lastScene.durationFrames) / config.meta.fps : 0;

    const record: RenderRecord = {
      id: `render-${timestamp}`,
      projectId,
      projectName: answers.projectName,
      createdAt: new Date(timestamp).toISOString(),
      durationSeconds,
      resolution: answers.resolution,
      fps: answers.fps,
      fileSizeBytes,
      exportTimeMs,
      qualityScore: direction?.scores?.overall,
      filePath: outputPath,
    };

    fs.writeFileSync(path.join(projectRendersDir(projectId), `render-${timestamp}.json`), JSON.stringify(record, null, 2));

    // Phase 5.1: every generated shot that actually made it into this successful render becomes
    // more "reusable" — real reuse tracking, not a fabricated number, incremented only for shots
    // whose layer genuinely appears in the rendered config.
    const generatedShotIds = config.scenes.flatMap((scene) => scene.layers.filter((l) => l.id.startsWith("generated-")).map((l) => l.id.replace(/^generated-/, "")));
    if (generatedShotIds.length > 0) {
      let memory = readVisualMemory(projectId);
      const usedAt = new Date(timestamp).toISOString();
      memory = {
        ...memory,
        generatedShots: memory.generatedShots.map((r) => (generatedShotIds.includes(r.shotId) ? { ...r, reuseCount: r.reuseCount + 1, lastUsedAt: usedAt } : r)),
      };
      writeVisualMemory(projectId, memory);
    }

    const generatedAssetSummary = computeGeneratedAssetSummary(projectId, config);
    const productionReport = {
      generatedAt: new Date(timestamp).toISOString(),
      uploadedAssetsUsed: generatedAssetSummary.beatsUsingUploadedBackground,
      generatedAssetsUsed: generatedAssetSummary.generatedApprovedCount + generatedAssetSummary.generatedReusedCount,
      generatedApproved: generatedAssetSummary.generatedApprovedCount,
      generatedReused: generatedAssetSummary.generatedReusedCount,
      visualMemoryHits: generatedAssetSummary.visualMemoryHitCount,
      providersUsed: generatedAssetSummary.providersUsed,
      totalBeatsWithBlueprintShots: generatedAssetSummary.beatsWithBlueprintShots,
      unusedOrMissing: generatedAssetSummary.missingCount,
      compositionTimeMs: renderStart - pipelineStart,
      generationRenderTimeMs: exportTimeMs,
    };
    fs.writeFileSync(path.join(projectRendersDir(projectId), `render-${timestamp}-production-report.json`), JSON.stringify(productionReport, null, 2));

    logEvent(projectId, { type: "render", jobType: "export", status: "completed", durationMs: Date.now() - pipelineStart, sceneCount: config.scenes.length });
    markLatestPatchRendered(projectId);
    return record;
  } catch (err) {
    const stillRunning = job.stages.find((s) => s.status === "running");
    if (stillRunning) updateStage(job.id, stillRunning.name, { status: "failed", message: (err as Error).message });
    logEvent(projectId, { type: "render", jobType: "export", status: "failed", durationMs: Date.now() - pipelineStart, error: (err as Error).message });
    throw err;
  }
}
