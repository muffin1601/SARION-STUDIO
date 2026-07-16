import { NextRequest, NextResponse } from "next/server";
import { createProject, listProjects } from "@/lib/engineBridge/projects";
import type { CreateProjectInput } from "@/lib/engineBridge/projects";

export async function GET() {
  const projects = listProjects();
  return NextResponse.json({ projects });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as CreateProjectInput;

  if (!body.projectName?.trim()) {
    return NextResponse.json({ error: "projectName is required" }, { status: 400 });
  }

  const answers = createProject(body);
  return NextResponse.json({ project: answers }, { status: 201 });
}
