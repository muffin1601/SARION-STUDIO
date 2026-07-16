import { NextRequest, NextResponse } from "next/server";
import { projectExists } from "@/lib/engineBridge/projects";
import { readProjectConfig, writeProjectConfig } from "@/lib/engineBridge/buildConfig";
import { readAssetOverrides, setAssetOverride, clearAssetOverride, overrideKey, type AssetOverridePriority } from "@/lib/engineBridge/assetOverrides";
import { readJsonBody, errorResponse } from "@/lib/http";
import { logEvent } from "@/lib/engineBridge/telemetry";

interface SetOverrideBody {
  sceneId?: string;
  layerId?: string;
  index?: number;
  name?: string;
  publicPath?: string;
  colors?: string[];
  priority?: AssetOverridePriority;
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  return NextResponse.json({ overrides: readAssetOverrides(params.id) });
}

/**
 * Sets a durable, rebuild-proof asset override (Priority 1 "user" or Priority 2 "pinned") AND
 * applies it to the live `project.config.json` in the same call, so the Studio reflects the
 * change immediately without waiting for a rebuild — the override is what makes that choice
 * survive the *next* rebuild, which previously discarded it silently.
 */
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const parsed = await readJsonBody<SetOverrideBody>(req);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;
  if (!body.sceneId || !body.layerId || !body.name || !body.publicPath || !body.priority) {
    return NextResponse.json({ error: "sceneId, layerId, name, publicPath, and priority are required" }, { status: 400 });
  }
  if (body.priority !== "user" && body.priority !== "pinned") {
    return NextResponse.json({ error: '"priority" must be "user" or "pinned"' }, { status: 400 });
  }

  try {
    const key = overrideKey(body.sceneId, body.layerId, body.index);
    const overrides = setAssetOverride(params.id, key, { name: body.name, publicPath: body.publicPath, colors: body.colors ?? [] }, body.priority);

    const config = readProjectConfig(params.id);
    if (config) {
      const assetRef = { name: body.name, publicPath: body.publicPath, colors: body.colors ?? [], matchedBy: body.priority };
      const scenes = config.scenes.map((scene) => {
        if (scene.id !== body.sceneId) return scene;
        return {
          ...scene,
          layers: scene.layers.map((layer) => {
            if (layer.id !== body.layerId) return layer;
            if (body.index === undefined) {
              return { ...layer, props: { ...layer.props, assetRef } };
            }
            const assetRefs = Array.isArray(layer.props.assetRefs) ? [...(layer.props.assetRefs as unknown[])] : [];
            assetRefs[body.index] = assetRef;
            return { ...layer, props: { ...layer.props, assetRefs } };
          }),
        };
      });
      writeProjectConfig(params.id, { ...config, scenes });
    }

    logEvent(params.id, { type: "edit", source: "inspector", action: "assetOverride", sceneId: body.sceneId, layerId: body.layerId });
    return NextResponse.json({ overrides, config: readProjectConfig(params.id) });
  } catch (err) {
    return errorResponse(err, "Couldn't set asset override", 500);
  }
}

/** Clears a durable override — reverts that layer to normal AI resolution on the *next*
 * rebuild (does not retroactively change the already-built config, same as every other
 * "takes effect at next Build" story.json-backed edit in this app). */
export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const sceneId = req.nextUrl.searchParams.get("sceneId");
  const layerId = req.nextUrl.searchParams.get("layerId");
  const indexParam = req.nextUrl.searchParams.get("index");
  if (!sceneId || !layerId) return NextResponse.json({ error: "sceneId and layerId query params are required" }, { status: 400 });

  const key = overrideKey(sceneId, layerId, indexParam ? Number(indexParam) : undefined);
  const overrides = clearAssetOverride(params.id, key);
  return NextResponse.json({ overrides });
}
