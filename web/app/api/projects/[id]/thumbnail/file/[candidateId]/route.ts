import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { projectDir } from "@/lib/engineBridge/paths";
import { readThumbnailMeta } from "@/lib/engineBridge/thumbnail";

/** Serves a generated thumbnail candidate PNG — mirrors the renders/[renderId]/file route's
 * pattern exactly (read the real file from disk, stream it back with the right content type). */
export async function GET(_req: NextRequest, { params }: { params: { id: string; candidateId: string } }) {
  const meta = readThumbnailMeta(params.id);
  const candidate = meta?.candidates.find((c) => c.id === params.candidateId);
  if (!candidate) return new NextResponse("Not found", { status: 404 });

  const filePath = path.join(projectDir(params.id), "thumbnails", candidate.file);
  if (!fs.existsSync(filePath)) return new NextResponse("Not found", { status: 404 });

  const body = fs.readFileSync(filePath);
  return new NextResponse(body, { headers: { "Content-Type": "image/png", "Cache-Control": "no-cache" } });
}
