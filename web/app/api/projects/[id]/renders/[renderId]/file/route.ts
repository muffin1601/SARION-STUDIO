import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { projectRendersDir } from "@/lib/engineBridge/paths";

export async function GET(_req: NextRequest, { params }: { params: { id: string; renderId: string } }) {
  const mp4Path = path.join(projectRendersDir(params.id), `${params.renderId}.mp4`);
  if (!fs.existsSync(mp4Path)) return new NextResponse("Not found", { status: 404 });

  const body = fs.readFileSync(mp4Path);
  return new NextResponse(body, {
    headers: {
      "Content-Type": "video/mp4",
      "Content-Disposition": `attachment; filename="${params.renderId}.mp4"`,
    },
  });
}
