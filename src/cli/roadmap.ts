/**
 * `npx tsx src/cli/roadmap.ts shorts` — after the 20th Short, writes SHORTS_REPORT.md
 * `npx tsx src/cli/roadmap.ts longform` — after the 5th long-form, writes LONGFORM_REPORT.md
 * `npx tsx src/cli/roadmap.ts final` — after all 25, writes SARION_STUDIO_V2_ROADMAP.md
 *
 * Aggregates every project's real telemetry.jsonl (never estimates) across the matching
 * format. Frequency/affected-project-count are computed automatically; Difficulty/ROI/
 * Priority are intentionally left as fields for a human (engineering-judgment) pass —
 * the plan is explicit that formula-scoring those would be dishonest precision.
 */
import fs from "fs";
import path from "path";

interface TelemetryEvent {
  ts: string;
  type: string;
  [key: string]: unknown;
}

function readJson<T>(file: string): T | null {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf-8")) : null;
}

function readEvents(file: string): TelemetryEvent[] {
  if (!fs.existsSync(file)) return [];
  return fs
    .readFileSync(file, "utf-8")
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter((e): e is TelemetryEvent => e !== null);
}

function table(headers: string[], rows: string[][]): string {
  if (rows.length === 0) return "_(none)_\n";
  const head = `| ${headers.join(" | ")} |\n| ${headers.map(() => "---").join(" | ")} |\n`;
  return head + rows.map((r) => `| ${r.join(" | ")} |`).join("\n") + "\n";
}

function topN(counts: Record<string, number>, n: number): Array<[string, number]> {
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n);
}

interface ProjectData {
  id: string;
  format: string;
  events: TelemetryEvent[];
}

function loadAllProjects(): ProjectData[] {
  const projectsDir = path.resolve(process.cwd(), "projects");
  if (!fs.existsSync(projectsDir)) return [];
  return fs
    .readdirSync(projectsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => {
      const dir = path.join(projectsDir, d.name);
      const answers = readJson<{ format: string }>(path.join(dir, "wizard-answers.json"));
      if (!answers) return null;
      return { id: d.name, format: answers.format, events: readEvents(path.join(dir, "telemetry.jsonl")) };
    })
    .filter((p): p is ProjectData => p !== null);
}

type AggregatedEvent = TelemetryEvent & { __projectId: string };

function aggregate(projects: ProjectData[]) {
  const allEvents: AggregatedEvent[] = projects.flatMap((p) => p.events.map((e): AggregatedEvent => ({ ...e, __projectId: p.id })));

  const editActionCounts: Record<string, number> = {};
  const errorContextCounts: Record<string, number> = {};
  const promptCounts: Record<string, number> = {};
  const assetSearchCounts: Record<string, number> = {};
  const panelOpenCounts: Record<string, number> = {};
  const renderDurations: number[] = [];
  const affectedProjectsByIssue: Record<string, Set<string>> = {};

  function markAffected(issue: string, projectId: string) {
    if (!affectedProjectsByIssue[issue]) affectedProjectsByIssue[issue] = new Set();
    affectedProjectsByIssue[issue].add(projectId);
  }

  for (const e of allEvents) {
    const projectId = e.__projectId as string;
    if (e.type === "edit" && e.action) {
      editActionCounts[e.action as string] = (editActionCounts[e.action as string] ?? 0) + 1;
      markAffected(`edit:${e.action}`, projectId);
    }
    if (e.type === "error") {
      errorContextCounts[e.context as string] = (errorContextCounts[e.context as string] ?? 0) + 1;
      markAffected(`error:${e.context}`, projectId);
    }
    if (e.type === "copilot_turn") {
      const p = (e.prompt as string).trim().toLowerCase();
      promptCounts[p] = (promptCounts[p] ?? 0) + 1;
      markAffected(`prompt:${p}`, projectId);
    }
    if (e.type === "client" && e.action === "asset_searched") {
      const q = (e.query as string).trim().toLowerCase();
      assetSearchCounts[q] = (assetSearchCounts[q] ?? 0) + 1;
    }
    if (e.type === "client" && e.action === "panel_opened") {
      panelOpenCounts[e.panel as string] = (panelOpenCounts[e.panel as string] ?? 0) + 1;
    }
    if (e.type === "render" && e.jobType === "export" && e.status === "completed") {
      renderDurations.push(e.durationMs as number);
    }
  }

  return { editActionCounts, errorContextCounts, promptCounts, assetSearchCounts, panelOpenCounts, renderDurations, affectedProjectsByIssue };
}

function renderSummarySection(projects: ProjectData[], title: string): string {
  const agg = aggregate(projects);
  const avgRender = agg.renderDurations.length ? agg.renderDurations.reduce((a, b) => a + b, 0) / agg.renderDurations.length : 0;

  return `# ${title}

Projects analyzed: ${projects.length} (${projects.map((p) => p.id).join(", ")})

## Most common Timeline/Inspector edits
${table(["Action", "Count", "Projects affected"], topN(agg.editActionCounts, 20).map(([k, v]) => [k, String(v), String(agg.affectedProjectsByIssue[`edit:${k}`]?.size ?? 0)]))}

## Most common AI Copilot prompts
${table(["Prompt", "Times sent", "Projects"], topN(agg.promptCounts, 20).map(([k, v]) => [k, String(v), String(agg.affectedProjectsByIssue[`prompt:${k}`]?.size ?? 0)]))}

## Most searched assets
${table(["Query", "Times searched"], topN(agg.assetSearchCounts, 20).map(([k, v]) => [k, String(v)]))}

## Most common failures
${table(["Error context", "Count", "Projects affected"], topN(agg.errorContextCounts, 20).map(([k, v]) => [k, String(v), String(agg.affectedProjectsByIssue[`error:${k}`]?.size ?? 0)]))}

## Panel usage across all sessions
${table(["Panel", "Total opens"], topN(agg.panelOpenCounts, 20).map(([k, v]) => [k, String(v)]))}

## Render performance
| Metric | Value |
| --- | --- |
| Renders completed | ${agg.renderDurations.length} |
| Average render pipeline time | ${avgRender ? `${Math.round(avgRender / 1000)}s` : "n/a"} |
`;
}

function main() {
  const mode = process.argv[2];
  if (!["shorts", "longform", "final"].includes(mode)) {
    console.error("Usage: npx tsx src/cli/roadmap.ts <shorts|longform|final>");
    process.exit(1);
  }

  const all = loadAllProjects();
  const shorts = all.filter((p) => p.format === "short");
  const longform = all.filter((p) => p.format === "long");
  const root = process.cwd();

  if (mode === "shorts") {
    fs.writeFileSync(path.join(root, "SHORTS_REPORT.md"), renderSummarySection(shorts, "Shorts Report (20 Shorts)"));
    console.log("Wrote SHORTS_REPORT.md");
    return;
  }
  if (mode === "longform") {
    fs.writeFileSync(path.join(root, "LONGFORM_REPORT.md"), renderSummarySection(longform, "Long-Form Report (5 Long-Form Videos)"));
    console.log("Wrote LONGFORM_REPORT.md");
    return;
  }

  // final: combine both, produce the roadmap with frequency/affected-projects computed,
  // and blank Difficulty/ROI/Priority fields for a human engineering-judgment pass.
  const agg = aggregate(all);
  const issues = Object.entries(agg.affectedProjectsByIssue)
    .map(([issue, projectSet]) => ({ issue, frequency: (agg.editActionCounts[issue.split(":")[1]] ?? agg.errorContextCounts[issue.split(":")[1]] ?? agg.promptCounts[issue.split(":")[1]]) ?? 0, affected: projectSet.size }))
    .sort((a, b) => b.affected - a.affected || b.frequency - a.frequency);

  const roadmap = `# SARION Studio V2 Roadmap

Generated from ${all.length} real production projects (${shorts.length} Shorts, ${longform.length} long-form) — every entry below is backed by measured telemetry, not assumption.

## Prioritization fields
For every issue: Problem / Evidence / Frequency / Affected Projects are computed automatically below. Estimated Development Time and Priority require reading the actual code for each fix and are intentionally left blank here for a follow-up engineering pass — filling them in without reading the code would be a guess dressed up as data.

${table(
  ["Issue", "Frequency", "Affected projects", "Estimated dev time", "Priority"],
  issues.slice(0, 40).map((i) => [i.issue, String(i.frequency), String(i.affected), "_TBD_", "_TBD_"])
)}

## Shorts-specific findings
See SHORTS_REPORT.md.

## Long-form-specific findings
See LONGFORM_REPORT.md.
`;

  fs.writeFileSync(path.join(root, "SARION_STUDIO_V2_ROADMAP.md"), roadmap);
  console.log("Wrote SARION_STUDIO_V2_ROADMAP.md");
}

main();
