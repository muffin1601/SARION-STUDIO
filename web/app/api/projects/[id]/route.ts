import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import {
  deleteProject,
  directionPath,
  getWizardAnswers,
  projectExists,
  readScript,
  storyPath,
  transcriptPath,
  updateWizardAnswers,
} from "@/lib/engineBridge/projects";
import { configPath } from "@/lib/engineBridge/projects";
import type { StoryDocument } from "@engine/story-engine/types";
import type { DirectionDocument } from "@engine/director/types";
import type { WizardAnswers } from "@/lib/engineBridge/types";
import { readJsonBody } from "@/lib/http";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const answers = getWizardAnswers(params.id)!;
  const hasStory = fs.existsSync(storyPath(params.id));
  const hasDirection = fs.existsSync(directionPath(params.id));

  let storySummary = null;
  if (hasStory) {
    const story: StoryDocument = JSON.parse(fs.readFileSync(storyPath(params.id), "utf-8"));
    storySummary = {
      beatCount: story.beats.length,
      actCount: story.acts.length,
      totalDurationSeconds: story.meta.totalDurationSeconds,
      sceneTemplateId: story.meta.sceneTemplateId,
      beats: story.beats.map((b) => ({
        id: b.id,
        purpose: b.purpose,
        headline: b.headline,
        start: b.start,
        end: b.end,
        dominantEmotion: b.dominantEmotion,
        intensity: b.intensity,
      })),
    };
  }

  let directionSummary = null;
  if (hasDirection) {
    const direction: DirectionDocument = JSON.parse(fs.readFileSync(directionPath(params.id), "utf-8"));
    directionSummary = {
      scores: direction.scores,
      qualityGate: direction.qualityGate,
      directorModeId: direction.meta.directorModeId,
      revisionCount: direction.meta.revisionCount,
      critiqueCount: direction.critique.length,
      thumbnail: direction.thumbnail,
      critique: direction.critique,
      latestRevisionActions: direction.revisionHistory[direction.revisionHistory.length - 1]?.actions ?? [],
      // Full per-beat direction (attentionScore/predictedDrop/etc.) — the Production
      // Dashboard's Scene Status cards need this; every other consumer of
      // `directionSummary` only reads the fields above, so adding this is additive.
      beats: direction.beats,
    };
  }

  return NextResponse.json({
    project: answers,
    script: readScript(params.id),
    hasTranscript: fs.existsSync(transcriptPath(params.id)),
    hasStory,
    hasDirection,
    hasConfig: fs.existsSync(configPath(params.id)),
    storySummary,
    directionSummary,
  });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }
  const parsed = await readJsonBody<Partial<WizardAnswers>>(req);
  if (!parsed.ok) return parsed.response;
  const updated = updateWizardAnswers(params.id, parsed.data);
  return NextResponse.json({ project: updated });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }
  deleteProject(params.id);
  return NextResponse.json({ ok: true });
}
