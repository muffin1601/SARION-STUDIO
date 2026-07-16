import fs from "fs";
import { NextRequest, NextResponse } from "next/server";
import { projectExists, storyPath } from "@/lib/engineBridge/projects";
import { readProjectConfig, readDirection } from "@/lib/engineBridge/buildConfig";
import { getSettings } from "@/lib/engineBridge/settings";
import { generateSceneReasoning, type SceneReasoningInput } from "@engine/copilot/DirectorReasoning";
import { readJsonBody, errorResponse } from "@/lib/http";
import type { StoryDocument } from "@engine/story-engine/types";
import type { DirectionDocument } from "@engine/director/types";

/**
 * The Director Screen's data source — real per-scene data assembled from story.json
 * (dominant emotion/intensity/camera/motion/pace), direction.json (attentionScore/
 * predictedDrop/audioEmphasis — per-beat, not the whole-document summary every other
 * route exposes), and project.config.json (transcript/assets actually in the scene).
 */
function assembleSceneData(projectId: string, sceneId: string): SceneReasoningInput & { headline: string } {
  const config = readProjectConfig(projectId);
  if (!config) throw new Error("project.config.json not found — run Build first");
  const scene = config.scenes.find((s) => s.id === sceneId);
  if (!scene) throw new Error(`Scene "${sceneId}" not found`);

  const storyFile = storyPath(projectId);
  const story: StoryDocument | null = fs.existsSync(storyFile) ? JSON.parse(fs.readFileSync(storyFile, "utf-8")) : null;
  const beat = story?.beats.find((b) => b.id === sceneId);

  const direction: DirectionDocument | null = readDirection(projectId);
  const beatDirection = direction?.beats.find((b) => b.beatId === sceneId);

  const assetNames = new Set<string>();
  for (const layer of scene.layers) {
    const ref = layer.props?.assetRef as { name?: string } | undefined;
    if (ref?.name) assetNames.add(ref.name);
  }

  return {
    headline: scene.headline,
    transcriptText: scene.transcriptText,
    role: scene.role,
    dominantEmotion: beat?.dominantEmotion ?? "unknown",
    intensity: beat?.intensity ?? 0,
    pace: beat?.pace ?? "medium",
    cameraType: beatDirection?.camera.primaryMove ?? beat?.camera.type ?? "static",
    cameraSpeed: beat?.camera.speed ?? "medium",
    motionIntensity: beatDirection?.motionIntensityOverride ?? beat?.motion.intensity ?? "standard",
    attentionScore: beatDirection?.attentionScore ?? 0,
    predictedDrop: beatDirection?.predictedDrop ?? false,
    audioEmphasis: beatDirection?.audioEmphasis ?? "normal",
    assetNames: [...assetNames],
  };
}

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const sceneId = req.nextUrl.searchParams.get("sceneId");
  if (!sceneId) return NextResponse.json({ error: "sceneId query param is required" }, { status: 400 });

  try {
    return NextResponse.json({ scene: assembleSceneData(params.id, sceneId) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Couldn't load scene data" }, { status: 400 });
  }
}

/** Generates the Gemini-written "why" explanation for this scene, grounded in the exact
 * same real data the GET above returns — no separate/duplicated data path. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const parsed = await readJsonBody<{ sceneId?: string }>(req);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;
  if (!body.sceneId) return NextResponse.json({ error: "sceneId is required" }, { status: 400 });

  const settings = getSettings();
  const apiKey = process.env.GEMINI_API_KEY;

  try {
    const sceneData = assembleSceneData(params.id, body.sceneId);
    const reasoning = await generateSceneReasoning(
      sceneData,
      { model: settings.copilotModel, temperature: settings.copilotTemperature, maxOutputTokens: settings.copilotMaxTokens },
      apiKey
    );
    return NextResponse.json({ reasoning });
  } catch (err) {
    return errorResponse(err, "Couldn't generate reasoning");
  }
}
