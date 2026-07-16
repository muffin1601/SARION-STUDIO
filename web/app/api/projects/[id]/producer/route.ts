import fs from "fs";
import { NextRequest, NextResponse } from "next/server";
import { projectExists, storyPath } from "@/lib/engineBridge/projects";
import { readProjectConfig, readDirection } from "@/lib/engineBridge/buildConfig";
import { getSettings } from "@/lib/engineBridge/settings";
import { logEvent } from "@/lib/engineBridge/telemetry";
import { analyzeProject } from "@/lib/producerAnalysis";
import { computeCreatorScore } from "@/lib/creatorScore";
import { generateProjectScoreReasoning } from "@engine/copilot/DirectorReasoning";
import { errorResponse } from "@/lib/http";
import type { StoryDocument } from "@engine/story-engine/types";

/**
 * GET: the Producer's real, computed view of the project — findings from
 * `analyzeProject` (pure heuristics over story/direction/config, never fabricated) and the
 * Creator Score (real Director scores + the new data-derived extensions). Never writes
 * anything — this is read-only analysis, same spirit as the Production Dashboard.
 */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  try {
    const config = readProjectConfig(params.id);
    const direction = readDirection(params.id);
    const story: StoryDocument | null = fs.existsSync(storyPath(params.id)) ? JSON.parse(fs.readFileSync(storyPath(params.id), "utf-8")) : null;

    const findings = analyzeProject(story, direction, config);

    let creatorScore = null;
    if (direction && story) {
      creatorScore = computeCreatorScore(direction.scores, story.beats, direction.beats, config);
    }

    return NextResponse.json({ findings, creatorScore });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Couldn't load Producer analysis";
    logEvent(params.id, { type: "error", context: "producer:get", message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/** POST: on-demand "why" explanation for the Creator Score — reuses the exact same
 * Gemini-grounded-reasoning pattern DirectorScreen already uses for per-scene reasoning,
 * just with a project-wide prompt variant. Never mutates the project. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  let config, direction, story: StoryDocument | null;
  try {
    config = readProjectConfig(params.id);
    direction = readDirection(params.id);
    story = fs.existsSync(storyPath(params.id)) ? JSON.parse(fs.readFileSync(storyPath(params.id), "utf-8")) : null;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Couldn't load project data";
    logEvent(params.id, { type: "error", context: "producer:post:read", message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
  if (!direction || !story) return NextResponse.json({ error: "Analysis has not been run for this project yet" }, { status: 400 });

  const creatorScore = computeCreatorScore(direction.scores, story.beats, direction.beats, config);
  const findings = analyzeProject(story, direction, config);

  const settings = getSettings();
  const apiKey = process.env.GEMINI_API_KEY;

  try {
    const reasoning = await generateProjectScoreReasoning(
      {
        scores: creatorScore as unknown as Record<string, number>,
        topFindings: findings.filter((f) => !f.positive).slice(0, 3).map((f) => f.message),
        sceneCount: story.beats.length,
      },
      { model: settings.copilotModel, temperature: settings.copilotTemperature, maxOutputTokens: settings.copilotMaxTokens },
      apiKey
    );
    return NextResponse.json({ reasoning });
  } catch (err) {
    logEvent(params.id, { type: "error", context: "producer:score-reasoning", message: err instanceof Error ? err.message : String(err) });
    return errorResponse(err, "Couldn't generate reasoning");
  }
}
