import { ApiError } from "./friendlyError";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: init?.body && !(init.body instanceof FormData) ? { "Content-Type": "application/json", ...init.headers } : init?.headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? `Request to ${url} failed (${res.status})`, data.kind);
  return data as T;
}

export const api = {
  listProjects: () => request<{ projects: import("./engineBridge/types").ProjectSummary[] }>("/api/projects"),
  createProject: (body: unknown) => request<{ project: import("./engineBridge/types").WizardAnswers }>("/api/projects", { method: "POST", body: JSON.stringify(body) }),
  getProject: (id: string) => request<any>(`/api/projects/${id}`),
  patchProject: (id: string, patch: unknown) => request<any>(`/api/projects/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deleteProject: (id: string) => request<{ ok: true }>(`/api/projects/${id}`, { method: "DELETE" }),

  saveScript: (id: string, script: string) => request<any>(`/api/projects/${id}/script`, { method: "POST", body: JSON.stringify({ script }) }),
  getScript: (id: string) => request<{ script: string }>(`/api/projects/${id}/script`),

  uploadVoice: (id: string, file: File) => {
    const form = new FormData();
    form.append("audio", file);
    return request<any>(`/api/projects/${id}/voice`, { method: "POST", body: form });
  },

  startAnalyze: (id: string) => request<{ jobId: string; job: import("./engineBridge/types").Job }>(`/api/projects/${id}/analyze`, { method: "POST" }),
  analyzeStatus: (id: string, jobId: string) => request<{ job: import("./engineBridge/types").Job }>(`/api/projects/${id}/analyze/status?jobId=${jobId}`),

  getAssets: (id: string, q?: string, category?: string) => {
    const qs = new URLSearchParams();
    if (q) qs.set("q", q);
    if (category) qs.set("category", category);
    return request<any>(`/api/projects/${id}/assets?${qs.toString()}`);
  },
  uploadAsset: (id: string, file: File, name: string, category: string, style?: string) => {
    const form = new FormData();
    form.append("file", file);
    form.append("name", name);
    form.append("category", category);
    if (style) form.append("style", style);
    return request<{ asset: any }>(`/api/projects/${id}/assets/upload`, { method: "POST", body: form });
  },
  uploadChecklistAsset: (id: string, file: File, checklistItemId: string) => {
    const form = new FormData();
    form.append("file", file);
    form.append("checklistItemId", checklistItemId);
    return request<{ asset: { id: string; name: string; publicPath: string }; validation: import("@engine/asset-engine/AssetChecklist").ChecklistValidationResult }>(
      `/api/projects/${id}/assets/upload`,
      { method: "POST", body: form }
    );
  },

  generateAssetChecklist: (id: string) =>
    request<{ checklist: import("@engine/asset-engine/AssetChecklist").AssetChecklist }>(`/api/projects/${id}/asset-checklist`, { method: "POST" }),
  getAssetChecklist: (id: string) =>
    request<{
      checklist: import("@engine/asset-engine/AssetChecklist").AssetChecklist | null;
      status: import("@engine/asset-engine/AssetChecklist").ChecklistStatusMap;
      missingRequired: import("@engine/asset-engine/AssetChecklist").ChecklistItem[];
    }>(`/api/projects/${id}/asset-checklist`),
  skipChecklistItem: (id: string, itemId: string) =>
    request<{ status: import("@engine/asset-engine/AssetChecklist").ChecklistStatusMap }>(`/api/projects/${id}/asset-checklist`, {
      method: "PATCH",
      body: JSON.stringify({ itemId, action: "skip" }),
    }),
  unskipChecklistItem: (id: string, itemId: string) =>
    request<{ status: import("@engine/asset-engine/AssetChecklist").ChecklistStatusMap }>(`/api/projects/${id}/asset-checklist`, {
      method: "PATCH",
      body: JSON.stringify({ itemId, action: "unskip" }),
    }),

  getCompositionPreview: (id: string, beatId: string) =>
    request<{ preview: import("./engineBridge/compositionPreview").CompositionPreview }>(`/api/projects/${id}/scenes/${beatId}/composition-preview`),

  getVisualMemory: (id: string) => request<{ visualMemory: import("@engine/visual-memory/types").VisualMemoryDocument }>(`/api/projects/${id}/visual-memory`),
  generateCharacter: (id: string, name: string, brandRole: string, notes?: string) =>
    request<{ visualMemory: import("@engine/visual-memory/types").VisualMemoryDocument }>(`/api/projects/${id}/visual-memory`, {
      method: "POST",
      body: JSON.stringify({ action: "generateCharacter", name, brandRole, notes }),
    }),
  generateEnvironment: (id: string, name: string, notes?: string) =>
    request<{ visualMemory: import("@engine/visual-memory/types").VisualMemoryDocument }>(`/api/projects/${id}/visual-memory`, {
      method: "POST",
      body: JSON.stringify({ action: "generateEnvironment", name, notes }),
    }),
  addProp: (id: string, name: string, category: string, description: string) =>
    request<{ visualMemory: import("@engine/visual-memory/types").VisualMemoryDocument }>(`/api/projects/${id}/visual-memory`, {
      method: "POST",
      body: JSON.stringify({ action: "addProp", name, category, description }),
    }),

  getProductionBlueprint: (id: string) => request<{ blueprint: import("@engine/director-ai/types").ProductionBlueprint | null }>(`/api/projects/${id}/production`),
  generateProductionBlueprint: (id: string) =>
    request<{ blueprint: import("@engine/director-ai/types").ProductionBlueprint }>(`/api/projects/${id}/production`, { method: "POST" }),

  getGeneration: (id: string) =>
    request<{
      queue: import("@engine/generation-engine/types").GenerationQueueItem[];
      cache: import("@engine/generation-engine/GenerationCache").GenerationCacheDocument;
      history: import("@engine/generation-engine/GenerationHistory").GenerationHistoryDocument;
      summary: import("@engine/generation-engine/GenerationHistory").HistorySummary;
    }>(`/api/projects/${id}/generation`),
  runGeneration: (id: string) =>
    request<{ job: import("./engineBridge/types").Job; queue: import("@engine/generation-engine/types").GenerationQueueItem[] }>(`/api/projects/${id}/generation`, {
      method: "POST",
    }),
  approveGenerationItem: (id: string, itemId: string) =>
    request<{ queue: import("@engine/generation-engine/types").GenerationQueueItem[] }>(`/api/projects/${id}/generation`, {
      method: "PATCH",
      body: JSON.stringify({ itemId, action: "approve" }),
    }),
  rejectGenerationItem: (id: string, itemId: string) =>
    request<{ queue: import("@engine/generation-engine/types").GenerationQueueItem[] }>(`/api/projects/${id}/generation`, {
      method: "PATCH",
      body: JSON.stringify({ itemId, action: "reject" }),
    }),
  pinGenerationItem: (id: string, itemId: string, pinned: boolean) =>
    request<{ queue: import("@engine/generation-engine/types").GenerationQueueItem[] }>(`/api/projects/${id}/generation`, {
      method: "PATCH",
      body: JSON.stringify({ itemId, action: pinned ? "pin" : "unpin" }),
    }),
  setCharacterLock: (id: string, targetId: string, locked: boolean) =>
    request<{ visualMemory: import("@engine/visual-memory/types").VisualMemoryDocument }>(`/api/projects/${id}/generation`, {
      method: "PATCH",
      body: JSON.stringify({ action: locked ? "lock" : "unlock", targetType: "character", targetId }),
    }),
  setEnvironmentLock: (id: string, targetId: string, locked: boolean) =>
    request<{ visualMemory: import("@engine/visual-memory/types").VisualMemoryDocument }>(`/api/projects/${id}/generation`, {
      method: "PATCH",
      body: JSON.stringify({ action: locked ? "lock" : "unlock", targetType: "environment", targetId }),
    }),

  getDiagnostics: (id: string) => request<import("./engineBridge/diagnostics").ProductionDiagnostics>(`/api/projects/${id}/diagnostics`),

  getProviderOverview: (id: string) => request<import("./engineBridge/providers").ProviderOverview>(`/api/projects/${id}/providers`),
  recordProviderReview: (id: string, itemId: string, providerId: string, approved: boolean, score: number, category: string) =>
    request<{ feedback: import("@engine/provider-layer/LearningEngine").ProviderFeedbackEntry[] }>(`/api/projects/${id}/providers`, {
      method: "POST",
      body: JSON.stringify({ itemId, providerId, approved, score, category }),
    }),
  updateSuggestedAsset: (id: string, beatId: string, role: "primary" | "supporting" | "background", assetType: string, assetName: string) =>
    request<{ story: any }>(`/api/projects/${id}/assets`, {
      method: "PATCH",
      body: JSON.stringify({ beatId, role, assetType, assetName }),
    }),

  build: (id: string) => request<any>(`/api/projects/${id}/build`, { method: "POST" }),
  getPreview: (id: string) => request<any>(`/api/projects/${id}/preview`),

  /** `source` is telemetry-only (which UI surface made this edit) — never changes the mutation itself. */
  updateScene: (id: string, sceneId: string, patch: unknown, source?: "inspector" | "timeline") =>
    request<{ config: import("@engine/types").ProjectConfig }>(`/api/projects/${id}/scenes`, {
      method: "PATCH",
      body: JSON.stringify({ action: "update", sceneId, patch, source }),
    }),
  reorderScenes: (id: string, orderedSceneIds: string[], source?: "inspector" | "timeline") =>
    request<{ config: import("@engine/types").ProjectConfig }>(`/api/projects/${id}/scenes`, {
      method: "PATCH",
      body: JSON.stringify({ action: "reorder", orderedSceneIds, source }),
    }),
  splitScene: (id: string, sceneId: string, atFrame: number, source?: "inspector" | "timeline") =>
    request<{ config: import("@engine/types").ProjectConfig }>(`/api/projects/${id}/scenes`, {
      method: "PATCH",
      body: JSON.stringify({ action: "split", sceneId, atFrame, source }),
    }),
  saveConfig: (id: string, config: import("@engine/types").ProjectConfig, undoRedoSource?: "undo" | "redo") =>
    request<{ config: import("@engine/types").ProjectConfig }>(
      `/api/projects/${id}/scenes${undoRedoSource ? `?source=${undoRedoSource}` : ""}`,
      { method: "PUT", body: JSON.stringify(config) }
    ),
  deleteScene: (id: string, sceneId: string, source?: "inspector" | "timeline") =>
    request<{ config: import("@engine/types").ProjectConfig }>(
      `/api/projects/${id}/scenes?sceneId=${encodeURIComponent(sceneId)}${source ? `&source=${source}` : ""}`,
      { method: "DELETE" }
    ),
  duplicateScene: (id: string, sceneId: string, source?: "inspector" | "timeline") =>
    request<{ config: import("@engine/types").ProjectConfig }>(`/api/projects/${id}/scenes`, {
      method: "PATCH",
      body: JSON.stringify({ action: "duplicate", sceneId, source }),
    }),
  updateLayer: (id: string, sceneId: string, layerId: string, patch: unknown, source?: "inspector" | "timeline") =>
    request<{ config: import("@engine/types").ProjectConfig }>(`/api/projects/${id}/scenes`, {
      method: "PATCH",
      body: JSON.stringify({ action: "updateLayer", sceneId, layerId, patch, source }),
    }),
  setAssetOverride: (
    id: string,
    body: { sceneId: string; layerId: string; index?: number; name: string; publicPath: string; colors?: string[]; priority: "user" | "pinned" }
  ) =>
    request<{ config: import("@engine/types").ProjectConfig }>(`/api/projects/${id}/asset-overrides`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  clearAssetOverride: (id: string, sceneId: string, layerId: string, index?: number) =>
    request<{ overrides: unknown }>(
      `/api/projects/${id}/asset-overrides?sceneId=${encodeURIComponent(sceneId)}&layerId=${encodeURIComponent(layerId)}${index !== undefined ? `&index=${index}` : ""}`,
      { method: "DELETE" }
    ),

  updateCaptionStyle: (id: string, patch: unknown, source?: "inspector" | "timeline") =>
    request<{ config: import("@engine/types").ProjectConfig }>(`/api/projects/${id}/scenes`, {
      method: "PATCH",
      body: JSON.stringify({ action: "updateCaptionStyle", patch, source }),
    }),
  updateAudio: (id: string, patch: unknown, source?: "inspector" | "timeline") =>
    request<{ config: import("@engine/types").ProjectConfig }>(`/api/projects/${id}/scenes`, {
      method: "PATCH",
      body: JSON.stringify({ action: "updateAudio", patch, source }),
    }),

  startExport: (id: string, options?: unknown) => request<{ jobId: string; job: import("./engineBridge/types").Job }>(`/api/projects/${id}/export`, { method: "POST", body: JSON.stringify(options ?? {}) }),
  exportStatus: (id: string, jobId: string) => request<{ job: import("./engineBridge/types").Job }>(`/api/projects/${id}/export/status?jobId=${jobId}`),

  listRenders: () => request<{ renders: import("./engineBridge/types").RenderRecord[] }>("/api/renders"),
  getPresets: () => request<any>("/api/presets"),
  getSettings: () => request<{ settings: import("./engineBridge/settings").StudioSettings; geminiKeyConfigured: boolean }>("/api/settings"),
  saveSettings: (patch: unknown) => request<any>("/api/settings", { method: "POST", body: JSON.stringify(patch) }),
  getStats: () => request<any>("/api/stats"),

  /** Raw fetch (not the generic JSON `request` helper) — the response may be a streamed
   * `text/event-stream` (Copilot streaming enabled) or a plain JSON body (streaming
   * disabled); CopilotPanel checks the Content-Type header to decide how to read it. */
  copilotSend: (id: string, body: { prompt: string; selectedSceneId?: string | null; selectedLayerId?: string | null }) =>
    fetch(`/api/projects/${id}/copilot`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  copilotHistory: (id: string) => request<{ history: import("@engine/copilot/ConversationMemory").ConversationTurn[] }>(`/api/projects/${id}/copilot`),
  copilotApply: (id: string, actions: unknown[]) =>
    request<{ config: import("@engine/types").ProjectConfig; executed: Array<{ action: unknown; ok: boolean; error?: string }> }>(
      `/api/projects/${id}/copilot/apply`,
      { method: "POST", body: JSON.stringify({ actions }) }
    ),

  getDirectorScreen: (id: string, sceneId: string) =>
    request<{ scene: import("@engine/copilot/DirectorReasoning").SceneReasoningInput & { headline: string } }>(
      `/api/projects/${id}/director-screen?sceneId=${encodeURIComponent(sceneId)}`
    ),
  generateDirectorReasoning: (id: string, sceneId: string) =>
    request<{ reasoning: string }>(`/api/projects/${id}/director-screen`, { method: "POST", body: JSON.stringify({ sceneId }) }),

  /** Fire-and-forget telemetry for client-only interactions with no server mutation
   * (panel/tab switches, asset searches) — never blocks, never surfaces an error toast;
   * a failed telemetry write must never be visible to someone using the editor. */
  track: (id: string, event: { type: "client"; action: string; [key: string]: unknown } | { type: "user_note"; content: string }) => {
    fetch(`/api/projects/${id}/telemetry`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(event) }).catch(() => {});
  },

  getProducerAnalysis: (id: string) =>
    request<{ findings: import("./producerAnalysis").ProducerFinding[]; creatorScore: import("./creatorScore").CreatorScore | null }>(
      `/api/projects/${id}/producer`
    ),
  explainCreatorScore: (id: string) => request<{ reasoning: string }>(`/api/projects/${id}/producer`, { method: "POST" }),
  proposePatch: (id: string, finding: import("./producerAnalysis").ProducerFinding) =>
    request<{ actions: import("@engine/copilot/types").CopilotAction[] }>(`/api/projects/${id}/producer/patches`, {
      method: "POST",
      body: JSON.stringify({ finding }),
    }),
  acceptPatch: (id: string, actions: unknown[], description?: string) =>
    request<{
      config: import("@engine/types").ProjectConfig;
      executed: Array<{ action: unknown; ok: boolean; error?: string }>;
      historyEntry: import("./engineBridge/patchHistory").PatchHistoryEntry;
    }>(`/api/projects/${id}/producer/patches`, { method: "PUT", body: JSON.stringify({ actions, description }) }),

  getPatchHistory: (id: string) => request<{ history: import("./engineBridge/patchHistory").PatchHistoryEntry[] }>(`/api/projects/${id}/producer/history`),
  rollbackPatch: (id: string, entryId: string) =>
    request<{ config: import("@engine/types").ProjectConfig }>(`/api/projects/${id}/producer/history`, {
      method: "POST",
      body: JSON.stringify({ entryId }),
    }),

  getThumbnails: (id: string) => request<{ meta: import("./engineBridge/thumbnail").ThumbnailMeta | null }>(`/api/projects/${id}/thumbnail`),
  generateThumbnails: (id: string) => request<{ meta: import("./engineBridge/thumbnail").ThumbnailMeta }>(`/api/projects/${id}/thumbnail`, { method: "POST" }),
  selectThumbnail: (id: string, candidateId: string) =>
    request<{ meta: import("./engineBridge/thumbnail").ThumbnailMeta }>(`/api/projects/${id}/thumbnail`, {
      method: "PATCH",
      body: JSON.stringify({ candidateId }),
    }),
  thumbnailFileUrl: (id: string, candidateId: string) => `/api/projects/${id}/thumbnail/file/${candidateId}`,

  getSeo: (id: string) => request<{ meta: import("./engineBridge/seo").SeoMeta | null }>(`/api/projects/${id}/seo`),
  generateSeo: (id: string) => request<{ meta: import("./engineBridge/seo").SeoMeta }>(`/api/projects/${id}/seo`, { method: "POST" }),
  selectSeoTitle: (id: string, titleIndex: number) =>
    request<{ meta: import("./engineBridge/seo").SeoMeta }>(`/api/projects/${id}/seo`, {
      method: "PATCH",
      body: JSON.stringify({ titleIndex }),
    }),
};
