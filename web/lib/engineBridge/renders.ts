import fs from "fs";
import path from "path";
import { PROJECTS_DIR, projectRendersDir } from "./paths";
import type { RenderRecord } from "./types";

export function listRendersForProject(projectId: string): RenderRecord[] {
  const dir = projectRendersDir(projectId);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf-8")) as RenderRecord)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function listAllRenders(): RenderRecord[] {
  if (!fs.existsSync(PROJECTS_DIR)) return [];
  const projectIds = fs.readdirSync(PROJECTS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  return projectIds
    .flatMap((id) => listRendersForProject(id))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}
