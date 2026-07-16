import { NextRequest, NextResponse } from "next/server";
import { projectExists } from "@/lib/engineBridge/projects";
import { getProviderOverview, recordHumanReview } from "@/lib/engineBridge/providers";
import { readJsonBody, errorResponse } from "@/lib/http";
import type { CinematicPresetId } from "@engine/cinematic-library/CinematicPresets";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  return NextResponse.json(getProviderOverview(params.id));
}

interface ReviewBody {
  itemId?: string;
  providerId?: string;
  approved?: boolean;
  score?: number;
  category?: CinematicPresetId;
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const parsed = await readJsonBody<ReviewBody>(req);
  if (!parsed.ok) return parsed.response;
  const { itemId, providerId, approved, score, category } = parsed.data;
  if (!itemId || !providerId || approved === undefined || score === undefined || !category) {
    return NextResponse.json({ error: '"itemId", "providerId", "approved", "score", and "category" are required' }, { status: 400 });
  }
  try {
    const feedback = recordHumanReview(params.id, itemId, providerId, approved, score, category);
    return NextResponse.json({ feedback });
  } catch (err) {
    return errorResponse(err, "Couldn't record review");
  }
}
