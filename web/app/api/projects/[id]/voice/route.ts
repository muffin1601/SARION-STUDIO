import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { projectPublicDir } from "@/lib/engineBridge/paths";
import { projectExists, updateWizardAnswers } from "@/lib/engineBridge/projects";
import { readFormData } from "@/lib/http";

const ALLOWED_EXTENSIONS = new Set(["mp3", "wav", "m4a"]);

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const parsed = await readFormData(req);
  if (!parsed.ok) return parsed.response;
  const file = parsed.data.get("audio");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No audio file provided (expected multipart field 'audio')" }, { status: 400 });
  }

  const ext = (file.name.split(".").pop() ?? "").toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return NextResponse.json({ error: `Unsupported audio format ".${ext}" — use mp3, wav, or m4a` }, { status: 400 });
  }

  const dir = projectPublicDir(params.id);
  fs.mkdirSync(dir, { recursive: true });
  const fileName = `voiceover.${ext}`;
  const absPath = path.join(dir, fileName);

  const arrayBuffer = await file.arrayBuffer();
  fs.writeFileSync(absPath, Buffer.from(arrayBuffer));

  const relativeToPublic = `projects/${params.id}/${fileName}`;
  const updated = updateWizardAnswers(params.id, { voiceoverFile: relativeToPublic });

  return NextResponse.json({ project: updated, sizeBytes: arrayBuffer.byteLength });
}
