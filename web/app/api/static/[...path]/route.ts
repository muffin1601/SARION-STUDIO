import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { PUBLIC_DIR } from "@/lib/engineBridge/paths";

const CONTENT_TYPES: Record<string, string> = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
  ".mp4": "video/mp4",
  ".json": "application/json",
};

/** Serves files out of STUDIO_ROOT/public — see next.config.js's rewrites for why this exists. */
export async function GET(_req: NextRequest, { params }: { params: { path: string[] } }) {
  const relative = params.path.join("/");
  const absolute = path.join(PUBLIC_DIR, relative);

  // never allow escaping PUBLIC_DIR via ../
  if (!absolute.startsWith(PUBLIC_DIR)) {
    return new NextResponse("Forbidden", { status: 403 });
  }
  if (!fs.existsSync(absolute) || !fs.statSync(absolute).isFile()) {
    return new NextResponse("Not found", { status: 404 });
  }

  const ext = path.extname(absolute).toLowerCase();
  const body = fs.readFileSync(absolute);
  return new NextResponse(body, {
    headers: {
      "Content-Type": CONTENT_TYPES[ext] ?? "application/octet-stream",
      "Cache-Control": "no-cache",
    },
  });
}
