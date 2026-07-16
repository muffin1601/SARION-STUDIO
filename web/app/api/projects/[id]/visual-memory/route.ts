import { NextRequest, NextResponse } from "next/server";
import { projectExists } from "@/lib/engineBridge/projects";
import { readVisualMemory, generateCharacterIntoMemory, generateEnvironmentIntoMemory, addCustomProp } from "@/lib/engineBridge/visualMemory";
import { readJsonBody, errorResponse } from "@/lib/http";
import type { PropProfile } from "@engine/prop-engine/types";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  return NextResponse.json({ visualMemory: readVisualMemory(params.id) });
}

interface VisualMemoryActionBody {
  action?: "generateCharacter" | "generateEnvironment" | "addProp";
  name?: string;
  brandRole?: string;
  notes?: string;
  category?: PropProfile["category"];
  description?: string;
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const parsed = await readJsonBody<VisualMemoryActionBody>(req);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  try {
    if (body.action === "generateCharacter") {
      if (!body.name || !body.brandRole) return NextResponse.json({ error: '"name" and "brandRole" are required' }, { status: 400 });
      const visualMemory = await generateCharacterIntoMemory(params.id, { name: body.name, brandRole: body.brandRole, notes: body.notes });
      return NextResponse.json({ visualMemory });
    }
    if (body.action === "generateEnvironment") {
      if (!body.name) return NextResponse.json({ error: '"name" is required' }, { status: 400 });
      const visualMemory = await generateEnvironmentIntoMemory(params.id, { name: body.name, notes: body.notes });
      return NextResponse.json({ visualMemory });
    }
    if (body.action === "addProp") {
      if (!body.name || !body.category || !body.description) return NextResponse.json({ error: '"name", "category", and "description" are required' }, { status: 400 });
      const visualMemory = addCustomProp(params.id, body.name, body.category, body.description);
      return NextResponse.json({ visualMemory });
    }
    return NextResponse.json({ error: '"action" must be one of: generateCharacter, generateEnvironment, addProp' }, { status: 400 });
  } catch (err) {
    return errorResponse(err, "Couldn't update Visual Memory");
  }
}
