import fs from "fs";
import path from "path";
import { PROJECTS_DIR, projectDir, projectPublicDir, projectRendersDir, slugifyProjectId } from "./paths";
import type { AspectRatio, FrameRate, Platform, ProjectSummary, Resolution, VideoFormat, WizardAnswers } from "./types";

function readJsonIfExists<T>(filePath: string): T | null {
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, "utf-8"));
}

export function wizardAnswersPath(id: string): string {
  return path.join(projectDir(id), "wizard-answers.json");
}
export function scriptPath(id: string): string {
  return path.join(projectDir(id), "script.txt");
}
export function transcriptPath(id: string): string {
  return path.join(projectDir(id), "transcript.json");
}
export function storyPath(id: string): string {
  return path.join(projectDir(id), "story.json");
}
export function directionPath(id: string): string {
  return path.join(projectDir(id), "direction.json");
}
export function configPath(id: string): string {
  return path.join(projectDir(id), "project.config.json");
}
export function visualMemoryPath(id: string): string {
  return path.join(projectDir(id), "visual-memory.json");
}
export function productionPath(id: string): string {
  return path.join(projectDir(id), "production.json");
}
export function generationQueuePath(id: string): string {
  return path.join(projectDir(id), "generation-queue.json");
}
export function generationCachePath(id: string): string {
  return path.join(projectDir(id), "generation-cache.json");
}
export function generationHistoryPath(id: string): string {
  return path.join(projectDir(id), "generation-history.json");
}
export function productionLogsPath(id: string): string {
  return path.join(projectDir(id), "production-logs.jsonl");
}
export function productionEventsPath(id: string): string {
  return path.join(projectDir(id), "production-events.json");
}
export function productionMetricsPath(id: string): string {
  return path.join(projectDir(id), "production-metrics.json");
}
export function providerFeedbackPath(id: string): string {
  return path.join(projectDir(id), "provider-feedback.json");
}

export interface CreateProjectInput {
  projectName: string;
  format: VideoFormat;
  aspectRatio: AspectRatio;
  resolution: Resolution;
  fps: FrameRate;
  platform: Platform;
  themeId: string;
  motionPackId: string;
  captionStyleId: string;
  directorModeId?: string;
}

export function createProject(input: CreateProjectInput): WizardAnswers {
  const id = slugifyProjectId(input.projectName);
  fs.mkdirSync(projectDir(id), { recursive: true });
  fs.mkdirSync(projectPublicDir(id), { recursive: true });
  fs.mkdirSync(projectRendersDir(id), { recursive: true });

  const now = new Date().toISOString();
  const answers: WizardAnswers = { ...input, projectId: id, createdAt: now, updatedAt: now };
  fs.writeFileSync(wizardAnswersPath(id), JSON.stringify(answers, null, 2));
  return answers;
}

export function getWizardAnswers(id: string): WizardAnswers | null {
  return readJsonIfExists<WizardAnswers>(wizardAnswersPath(id));
}

export function updateWizardAnswers(id: string, patch: Partial<WizardAnswers>): WizardAnswers {
  const existing = getWizardAnswers(id);
  if (!existing) throw new Error(`Project "${id}" not found`);
  const updated: WizardAnswers = { ...existing, ...patch, updatedAt: new Date().toISOString() };
  fs.writeFileSync(wizardAnswersPath(id), JSON.stringify(updated, null, 2));
  return updated;
}

export function projectExists(id: string): boolean {
  return fs.existsSync(wizardAnswersPath(id));
}

export function deleteProject(id: string): void {
  fs.rmSync(projectDir(id), { recursive: true, force: true });
}

export function saveScript(id: string, script: string): void {
  fs.writeFileSync(scriptPath(id), script, "utf-8");
}

export function readScript(id: string): string | null {
  return fs.existsSync(scriptPath(id)) ? fs.readFileSync(scriptPath(id), "utf-8") : null;
}

function countRenders(id: string): number {
  const dir = projectRendersDir(id);
  if (!fs.existsSync(dir)) return 0;
  return fs.readdirSync(dir).filter((f) => f.endsWith(".json")).length;
}

export function listProjects(): ProjectSummary[] {
  if (!fs.existsSync(PROJECTS_DIR)) return [];

  const ids = fs.readdirSync(PROJECTS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);

  return ids
    .map((id): ProjectSummary | null => {
      const answers = getWizardAnswers(id);
      if (!answers) return null;

      const direction = readJsonIfExists<{ scores?: { overall?: number }; thumbnail?: { text?: string } }>(directionPath(id));

      return {
        id,
        name: answers.projectName,
        createdAt: answers.createdAt,
        updatedAt: answers.updatedAt,
        format: answers.format,
        platform: answers.platform,
        themeId: answers.themeId,
        hasScript: fs.existsSync(scriptPath(id)),
        hasVoice: !!answers.voiceoverFile,
        hasTranscript: fs.existsSync(transcriptPath(id)),
        hasStory: fs.existsSync(storyPath(id)),
        hasDirection: fs.existsSync(directionPath(id)),
        hasConfig: fs.existsSync(configPath(id)),
        renderCount: countRenders(id),
        latestQualityScore: direction?.scores?.overall,
        thumbnailText: direction?.thumbnail?.text,
      };
    })
    .filter((p): p is ProjectSummary => p !== null)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export function getProjectDiskUsageBytes(id: string): number {
  const dir = projectDir(id);
  if (!fs.existsSync(dir)) return 0;
  let total = 0;
  const walk = (p: string) => {
    for (const entry of fs.readdirSync(p, { withFileTypes: true })) {
      const full = path.join(p, entry.name);
      if (entry.isDirectory()) walk(full);
      else total += fs.statSync(full).size;
    }
  };
  walk(dir);
  return total;
}
