import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import { transcriptPath } from "@/lib/engineBridge/projects";
import { readProjectConfig } from "@/lib/engineBridge/buildConfig";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const config = readProjectConfig(params.id);
    if (!config) {
      return NextResponse.json({ error: "project.config.json not found — run Build first" }, { status: 404 });
    }
    const transcriptWords = fs.existsSync(transcriptPath(params.id))
      ? JSON.parse(fs.readFileSync(transcriptPath(params.id), "utf-8"))
      : [];

    return NextResponse.json({ config, transcriptWords });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Couldn't load preview" }, { status: 500 });
  }
}
