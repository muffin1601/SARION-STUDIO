import path from "path";

/**
 * Every path the web app needs into the existing SARION Studio repo. `web/`
 * is a sibling of `src/`/`projects/`/`assets/`/`public/`, one level below
 * the studio root — this file is the single source of truth for that
 * relationship so no route/lib file hardcodes "../../" more than once.
 */
export const STUDIO_ROOT = path.resolve(process.cwd(), "..");
export const PROJECTS_DIR = path.join(STUDIO_ROOT, "projects");
export const ASSETS_ROOT = path.join(STUDIO_ROOT, "assets");
export const ASSET_INDEX_PATH = path.join(STUDIO_ROOT, "asset-index.json");
export const PUBLIC_DIR = path.join(STUDIO_ROOT, "public");
export const STUDIO_SETTINGS_PATH = path.join(STUDIO_ROOT, "studio-settings.json");

export function projectDir(id: string): string {
  return path.join(PROJECTS_DIR, id);
}

export function projectPublicDir(id: string): string {
  // Namespaced under public/projects/<id>/ so multiple projects' voiceover
  // files never collide in the single shared public/ dir the renderer reads
  // from (Phase 1's `staticFile()` convention, unmodified).
  return path.join(PUBLIC_DIR, "projects", id);
}

export function projectRendersDir(id: string): string {
  return path.join(projectDir(id), "renders");
}

/** Slugifies a project name into a filesystem-safe, unique-enough id. */
export function slugifyProjectId(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 40);
  const suffix = Date.now().toString(36).slice(-5);
  return `${base || "project"}-${suffix}`;
}
