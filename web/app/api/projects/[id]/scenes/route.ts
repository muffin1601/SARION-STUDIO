import { NextRequest, NextResponse } from "next/server";
import { projectExists } from "@/lib/engineBridge/projects";
import {
  deleteScene,
  duplicateScene,
  reorderScenes,
  splitScene,
  updateAudioSettings,
  updateCaptionStyleOverride,
  updateLayer,
  updateScene,
  writeProjectConfig,
} from "@/lib/engineBridge/buildConfig";
import type { ProjectConfig } from "@engine/types";
import { logEvent } from "@/lib/engineBridge/telemetry";
import { readJsonBody } from "@/lib/http";

type Source = "inspector" | "timeline";

function fail(projectId: string, context: string, err: unknown, status = 400) {
  const message = err instanceof Error ? err.message : "Request failed";
  logEvent(projectId, { type: "error", context, message });
  return NextResponse.json({ error: message }, { status });
}

/**
 * PATCH body shapes (discriminated by `action`); every shape accepts an optional `source`
 * ("inspector" | "timeline", defaulted below per action) purely for telemetry — it never
 * affects what the mutation does.
 *  - { action: "update", sceneId, patch: { durationFrames?, headline?, subtitle?, role?, transitionInPresetId?, motionDirective?, effects?, visible?, locked?, notes? }, source? }
 *  - { action: "reorder", orderedSceneIds: string[], source? }
 *  - { action: "split", sceneId, atFrame: number, source? }
 *  - { action: "updateLayer", sceneId, layerId, patch: { transform?, animation?, delayFrames?, respectSafeArea?, emphasis?, props? }, source? }
 *  - { action: "updateCaptionStyle", patch: Partial<CaptionStyle>, source? }
 *  - { action: "updateAudio", patch: { musicDucking?, sfxCuePatch? }, source? }
 *  - { action: "duplicate", sceneId, source? }
 */
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const parsed = await readJsonBody<any>(req); // eslint-disable-line @typescript-eslint/no-explicit-any -- matches this route's pre-existing untyped-body convention below
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  try {
    if (body.action === "update") {
      const config = updateScene(params.id, body.sceneId, body.patch ?? {});
      logEvent(params.id, { type: "edit", source: (body.source as Source) ?? "inspector", action: "updateScene", sceneId: body.sceneId });
      return NextResponse.json({ config });
    }
    if (body.action === "reorder") {
      const config = reorderScenes(params.id, body.orderedSceneIds);
      logEvent(params.id, { type: "edit", source: (body.source as Source) ?? "timeline", action: "reorderScenes" });
      return NextResponse.json({ config });
    }
    if (body.action === "split") {
      const config = splitScene(params.id, body.sceneId, body.atFrame);
      logEvent(params.id, { type: "edit", source: (body.source as Source) ?? "timeline", action: "splitScene", sceneId: body.sceneId });
      return NextResponse.json({ config });
    }
    if (body.action === "updateLayer") {
      const config = updateLayer(params.id, body.sceneId, body.layerId, body.patch ?? {});
      logEvent(params.id, { type: "edit", source: (body.source as Source) ?? "inspector", action: "updateLayer", sceneId: body.sceneId, layerId: body.layerId });
      return NextResponse.json({ config });
    }
    if (body.action === "updateCaptionStyle") {
      const config = updateCaptionStyleOverride(params.id, body.patch ?? {});
      logEvent(params.id, { type: "edit", source: (body.source as Source) ?? "inspector", action: "updateCaptionStyleOverride" });
      return NextResponse.json({ config });
    }
    if (body.action === "updateAudio") {
      const config = updateAudioSettings(params.id, body.patch ?? {});
      logEvent(params.id, { type: "edit", source: (body.source as Source) ?? "inspector", action: "updateAudioSettings" });
      return NextResponse.json({ config });
    }
    if (body.action === "duplicate") {
      const config = duplicateScene(params.id, body.sceneId);
      logEvent(params.id, { type: "edit", source: (body.source as Source) ?? "timeline", action: "duplicateScene", sceneId: body.sceneId });
      return NextResponse.json({ config });
    }
    return NextResponse.json({ error: `Unknown action "${body.action}"` }, { status: 400 });
  } catch (err) {
    return fail(params.id, `scenes:PATCH:${body.action}`, err);
  }
}

/** Full-config overwrite — used by the editor's undo/redo to persist a restored snapshot.
 * `?source=undo|redo` on the query string tells telemetry which one (the body is the raw
 * ProjectConfig, not a wrapped action, so it can't carry `source` itself). */
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }
  try {
    const config: ProjectConfig = await req.json();
    writeProjectConfig(params.id, config);
    const source = req.nextUrl.searchParams.get("source");
    if (source === "undo" || source === "redo") {
      logEvent(params.id, { type: "edit", source });
    }
    return NextResponse.json({ config });
  } catch (err) {
    return fail(params.id, "scenes:PUT", err);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const sceneId = req.nextUrl.searchParams.get("sceneId");
  if (!sceneId) {
    return NextResponse.json({ error: "sceneId query param is required" }, { status: 400 });
  }
  const source = (req.nextUrl.searchParams.get("source") as Source) ?? "timeline";

  try {
    const config = deleteScene(params.id, sceneId);
    logEvent(params.id, { type: "edit", source, action: "deleteScene", sceneId });
    return NextResponse.json({ config });
  } catch (err) {
    return fail(params.id, "scenes:DELETE", err);
  }
}
