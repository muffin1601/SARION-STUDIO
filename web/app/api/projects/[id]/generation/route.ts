import { NextRequest, NextResponse } from "next/server";
import { projectExists } from "@/lib/engineBridge/projects";
import { runGenerationForProject, readGenerationQueue, readGenerationCache, readGenerationHistory, updateQueueItem } from "@/lib/engineBridge/generation";
import { summarizeHistory } from "@engine/generation-engine/GenerationHistory";
import { logEvent } from "@/lib/engineBridge/telemetry";
import { readJsonBody, errorResponse } from "@/lib/http";
import { readVisualMemory, writeVisualMemory } from "@/lib/engineBridge/visualMemory";
import { lockCharacter, unlockCharacter } from "@engine/generation-engine/CharacterLock";
import { lockEnvironment, unlockEnvironment } from "@engine/generation-engine/EnvironmentLock";
import { upsertCharacter } from "@engine/character-engine/CharacterLibrary";
import { upsertEnvironment } from "@engine/environment-engine/EnvironmentLibrary";
import { withProductionTracking } from "@/lib/engineBridge/productionCore";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const queue = readGenerationQueue(params.id);
  const cache = readGenerationCache(params.id);
  const history = readGenerationHistory(params.id);
  return NextResponse.json({ queue, cache, history, summary: summarizeHistory(history) });
}

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  try {
    const result = await withProductionTracking(params.id, "generation", "GenerationEngine", "AssetGenerated", () => runGenerationForProject(params.id));
    logEvent(params.id, { type: "client", action: "generation_run" });
    return NextResponse.json(result);
  } catch (err) {
    logEvent(params.id, { type: "error", context: "generation:run", message: err instanceof Error ? err.message : String(err) });
    return errorResponse(err, "Couldn't run generation");
  }
}

interface GenerationPatchBody {
  itemId?: string;
  action?: "approve" | "reject" | "pin" | "unpin" | "lock" | "unlock";
  targetType?: "character" | "environment";
  targetId?: string;
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const parsed = await readJsonBody<GenerationPatchBody>(req);
  if (!parsed.ok) return parsed.response;
  const { itemId, action, targetType, targetId } = parsed.data;
  if (!action) return NextResponse.json({ error: '"action" is required' }, { status: 400 });

  if (action === "lock" || action === "unlock") {
    if (!targetType || !targetId) return NextResponse.json({ error: '"targetType" and "targetId" are required for lock/unlock' }, { status: 400 });
    const visualMemory = readVisualMemory(params.id);
    if (targetType === "character") {
      const character = visualMemory.characters.find((c) => c.id === targetId);
      if (!character) return NextResponse.json({ error: `Character "${targetId}" not found` }, { status: 404 });
      const updated = action === "lock" ? lockCharacter(character) : unlockCharacter(character);
      const doc = { ...visualMemory, characters: upsertCharacter(visualMemory.characters, updated) };
      writeVisualMemory(params.id, doc);
      return NextResponse.json({ visualMemory: doc });
    }
    const environment = visualMemory.environments.find((e) => e.id === targetId);
    if (!environment) return NextResponse.json({ error: `Environment "${targetId}" not found` }, { status: 404 });
    const updated = action === "lock" ? lockEnvironment(environment) : unlockEnvironment(environment);
    const doc = { ...visualMemory, environments: upsertEnvironment(visualMemory.environments, updated) };
    writeVisualMemory(params.id, doc);
    return NextResponse.json({ visualMemory: doc });
  }

  if (!itemId) return NextResponse.json({ error: '"itemId" is required' }, { status: 400 });
  const patch =
    action === "approve" ? { approved: true } : action === "reject" ? { approved: false } : action === "pin" ? { pinned: true } : { pinned: false };
  const queue = updateQueueItem(params.id, itemId, patch);
  return NextResponse.json({ queue });
}
