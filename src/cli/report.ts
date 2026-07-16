/**
 * `npx tsx src/cli/report.ts <projectId>` — reads a project's real telemetry.jsonl +
 * project.config.json + direction.json + renders/*.json and writes
 * `projects/<id>/validation-report.md` (objective, measured data only) and a
 * `production-review.md` skeleton (objective friction signals pre-filled, subjective
 * sections left as placeholders for a human/collaborative pass) — part of the 25-video
 * SARION Studio validation program. Every number here comes from a real logged event;
 * nothing is estimated or fabricated.
 */
import fs from "fs";
import path from "path";

interface TelemetryEvent {
  ts: string;
  type: string;
  [key: string]: unknown;
}

interface WizardAnswers {
  projectId: string;
  projectName: string;
  format: string;
  platform: string;
  themeId: string;
  motionPackId: string;
  captionStyleId: string;
  directorModeId?: string;
  fps: number;
  createdAt: string;
  updatedAt: string;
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

function msBetween(a: string, b: string): number {
  return new Date(b).getTime() - new Date(a).getTime();
}

function formatDuration(ms: number): string {
  if (ms < 0 || !Number.isFinite(ms)) return "n/a";
  const s = Math.round(ms / 1000);
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return m > 0 ? `${m}m ${rem}s` : `${rem}s`;
}

function countBy<T>(items: T[], key: (item: T) => string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const item of items) {
    const k = key(item);
    counts[k] = (counts[k] ?? 0) + 1;
  }
  return counts;
}

function table(headers: string[], rows: string[][]): string {
  if (rows.length === 0) return "_(none)_\n";
  const head = `| ${headers.join(" | ")} |\n| ${headers.map(() => "---").join(" | ")} |\n`;
  return head + rows.map((r) => `| ${r.join(" | ")} |`).join("\n") + "\n";
}

function main() {
  const projectId = process.argv[2];
  if (!projectId) {
    console.error("Usage: npx tsx src/cli/report.ts <projectId>");
    process.exit(1);
  }

  const projectDir = path.resolve(process.cwd(), "projects", projectId);
  if (!fs.existsSync(projectDir)) {
    console.error(`No such project: ${projectDir}`);
    process.exit(1);
  }

  const answers = readJson<WizardAnswers>(path.join(projectDir, "wizard-answers.json"));
  const config = readJson<any>(path.join(projectDir, "project.config.json"));
  const events = readEvents(path.join(projectDir, "telemetry.jsonl"));

  const rendersDir = path.join(projectDir, "renders");
  const renderRecords = fs.existsSync(rendersDir)
    ? fs
        .readdirSync(rendersDir)
        .filter((f) => f.endsWith(".json"))
        .map((f) => readJson<any>(path.join(rendersDir, f)))
        .filter(Boolean)
    : [];

  // ---- Project facts ----
  const sceneCount = config?.scenes?.length ?? 0;
  const assetNames = new Set<string>();
  for (const scene of config?.scenes ?? []) {
    for (const layer of scene.layers ?? []) {
      const ref = layer.props?.assetRef;
      if (ref?.name) assetNames.add(ref.name);
      if (Array.isArray(layer.props?.assetRefs)) {
        for (const r of layer.props.assetRefs) if (r?.name) assetNames.add(r.name);
      }
    }
  }
  const lastScene = config?.scenes?.[config.scenes.length - 1];
  const durationSeconds = lastScene && config ? (lastScene.startFrame + lastScene.durationFrames) / config.meta.fps : 0;

  // ---- Timing ----
  const sorted = [...events].sort((a, b) => new Date(a.ts).getTime() - new Date(b.ts).getTime());
  const firstEventTs = sorted[0]?.ts ?? answers?.createdAt;
  const renderEvents = sorted.filter((e) => e.type === "render");
  const firstRenderTs = renderEvents.find((e) => e.jobType === "export" && e.status === "completed")?.ts;
  const lastRenderTs = [...renderEvents].reverse().find((e) => e.jobType === "export" && e.status === "completed")?.ts;
  const firstAnalyzeTs = renderEvents.find((e) => e.jobType === "analyze")?.ts;

  // ---- Edits ----
  const editEvents = sorted.filter((e) => e.type === "edit");
  const editsBySource = countBy(editEvents, (e) => e.source as string);
  const editsByAction = countBy(
    editEvents.filter((e) => e.action),
    (e) => e.action as string
  );

  // ---- Copilot ----
  const copilotTurns = sorted.filter((e) => e.type === "copilot_turn");
  const copilotApplies = sorted.filter((e) => e.type === "copilot_apply");
  const promptCounts = countBy(copilotTurns, (e) => (e.prompt as string).trim().toLowerCase());
  const repeatedPrompts = Object.entries(promptCounts).filter(([, n]) => n > 1);
  const totalCopilotActionsProposed = copilotTurns.reduce((sum, e) => sum + ((e.actionCount as number) ?? 0), 0);
  const totalCopilotActionsApplied = copilotApplies.reduce((sum, e) => sum + ((e.actionCount as number) ?? 0), 0);
  const totalCopilotActionsFailed = copilotApplies.reduce((sum, e) => sum + ((e.failedActions as number) ?? 0), 0);

  // ---- Client interactions ----
  const clientEvents = sorted.filter((e) => e.type === "client");
  const panelOpens = countBy(
    clientEvents.filter((e) => e.action === "panel_opened"),
    (e) => e.panel as string
  );
  const tabSwitches = countBy(
    clientEvents.filter((e) => e.action === "tab_switched"),
    (e) => e.tab as string
  );
  const assetSearches = clientEvents.filter((e) => e.action === "asset_searched");
  const searchQueryCounts = countBy(assetSearches, (e) => (e.query as string).trim().toLowerCase());
  const repeatedSearches = Object.entries(searchQueryCounts).filter(([, n]) => n > 1);
  const assetReplaceCount = clientEvents.filter((e) => e.action === "asset_replaced").length;
  const undoClicks = clientEvents.filter((e) => e.action === "undo_clicked").length;
  const redoClicks = clientEvents.filter((e) => e.action === "redo_clicked").length;
  const undoEdits = editEvents.filter((e) => e.source === "undo").length;
  const redoEdits = editEvents.filter((e) => e.source === "redo").length;

  // ---- Errors ----
  const errorEvents = sorted.filter((e) => e.type === "error");

  // ---- Friction signals (objective, derived) ----
  const friction: string[] = [];
  for (const [query, n] of repeatedSearches) friction.push(`Asset search "${query}" repeated ${n} times in this session.`);
  for (const [panel, n] of Object.entries(panelOpens)) if (n >= 5) friction.push(`"${panel}" panel opened ${n} times — possible repeated back-and-forth.`);
  for (const [action, n] of Object.entries(editsByAction)) if (n >= 8) friction.push(`"${action}" performed ${n} times — check if this should be a single bulk action.`);
  if (undoClicks > 0 && undoClicks !== undoEdits) {
    friction.push(`Undo button clicked ${undoClicks} times but only ${undoEdits} actually persisted an edit — the Undo button may not be syncing correctly (compare to Ctrl+Z, which persists every time).`);
  }
  if (repeatedPrompts.length > 0) for (const [prompt, n] of repeatedPrompts) friction.push(`Copilot prompt "${prompt}" sent ${n} times — may indicate the first attempt didn't produce the expected result.`);

  // ---- Render stats ----
  const renderRows = renderRecords.map((r) => [r.id, formatDuration(r.exportTimeMs), `${(r.fileSizeBytes / 1e6).toFixed(1)} MB`, String(r.qualityScore ?? "n/a")]);

  const validationReport = `# Validation Report — ${answers?.projectName ?? projectId}

## Project
| Field | Value |
| --- | --- |
| Project ID | ${projectId} |
| Format | ${answers?.format ?? "n/a"} |
| Platform | ${answers?.platform ?? "n/a"} |
| Duration | ${durationSeconds.toFixed(1)}s |
| Scenes | ${sceneCount} |
| Distinct assets used | ${assetNames.size} |
| Motion pack | ${answers?.motionPackId ?? "n/a"} |
| Director mode | ${answers?.directorModeId ?? "n/a"} |
| Caption style | ${answers?.captionStyleId ?? "n/a"} |
| Theme | ${answers?.themeId ?? "n/a"} |

## Timing
| Milestone | Timestamp | Elapsed from first event |
| --- | --- | --- |
| Project created | ${answers?.createdAt ?? "n/a"} | — |
| First event logged | ${firstEventTs ?? "n/a"} | — |
| First AI analysis | ${firstAnalyzeTs ?? "n/a"} | ${firstAnalyzeTs && firstEventTs ? formatDuration(msBetween(firstEventTs, firstAnalyzeTs)) : "n/a"} |
| First usable render | ${firstRenderTs ?? "n/a"} | ${firstRenderTs && firstEventTs ? formatDuration(msBetween(firstEventTs, firstRenderTs)) : "n/a"} |
| Final export | ${lastRenderTs ?? "n/a"} | ${lastRenderTs && firstEventTs ? formatDuration(msBetween(firstEventTs, lastRenderTs)) : "n/a"} |

**Total production time (first event → final export):** ${lastRenderTs && firstEventTs ? formatDuration(msBetween(firstEventTs, lastRenderTs)) : "n/a"}

## Renders
${table(["Render ID", "Export time", "File size", "Quality score"], renderRows)}

## Manual edits by source
${table(["Source", "Count"], Object.entries(editsBySource).map(([k, v]) => [k, String(v)]))}

## Manual edits by action type
${table(["Action", "Count"], Object.entries(editsByAction).map(([k, v]) => [k, String(v)]))}

## AI Copilot
| Metric | Value |
| --- | --- |
| Prompts sent | ${copilotTurns.length} |
| Repeated prompts | ${repeatedPrompts.length} |
| Actions proposed (total) | ${totalCopilotActionsProposed} |
| Plans applied | ${copilotApplies.length} |
| Actions applied (total) | ${totalCopilotActionsApplied} |
| Actions that failed on apply | ${totalCopilotActionsFailed} |
| Plans proposed but never applied | ${copilotTurns.length - copilotApplies.length} |

${repeatedPrompts.length > 0 ? "### Repeated prompts\n" + table(["Prompt", "Times sent"], repeatedPrompts.map(([p, n]) => [p, String(n)])) : ""}

## Undo / Redo
| Metric | Value |
| --- | --- |
| Undo button clicks | ${undoClicks} |
| Undo edits actually persisted | ${undoEdits} |
| Redo button clicks | ${redoClicks} |
| Redo edits actually persisted | ${redoEdits} |

## Asset activity
| Metric | Value |
| --- | --- |
| Searches performed | ${assetSearches.length} |
| Distinct queries | ${Object.keys(searchQueryCounts).length} |
| Repeated queries | ${repeatedSearches.length} |
| Assets replaced | ${assetReplaceCount} |

## Editor panel / tab usage
${table(["Panel", "Opens"], Object.entries(panelOpens).map(([k, v]) => [k, String(v)]))}
${table(["Inspector tab", "Switches"], Object.entries(tabSwitches).map(([k, v]) => [k, String(v)]))}

## Errors logged
${table(["Context", "Message"], errorEvents.map((e) => [String(e.context), String(e.message)]))}

## Friction signals (derived automatically from the event log)
${friction.length > 0 ? friction.map((f) => `- ${f}`).join("\n") : "_(none detected)_"}
`;

  fs.writeFileSync(path.join(projectDir, "validation-report.md"), validationReport);

  const productionReview = `# Production Review — ${answers?.projectName ?? projectId}

## Objective friction signals (auto-derived — see validation-report.md for full data)
${friction.length > 0 ? friction.map((f) => `- ${f}`).join("\n") : "_(none detected)_"}

## What worked well
_(fill in after reviewing this session — what required zero friction)_

## What slowed the user down
_(fill in — cross-reference the friction signals above)_

## What should be automated
_(fill in)_

## What should be redesigned
_(fill in)_

## What should be removed
_(fill in — check "Editor panel / tab usage" in validation-report.md for anything never opened)_

## What should become one-click
_(fill in)_

## User notes
${sorted.filter((e) => e.type === "user_note").map((e) => `- ${e.content}`).join("\n") || "_(none recorded — add via api.track({type:\"user_note\", content}) or tell the assistant directly)_"}
`;

  fs.writeFileSync(path.join(projectDir, "production-review.md"), productionReview);

  console.log(`Wrote ${path.join(projectDir, "validation-report.md")}`);
  console.log(`Wrote ${path.join(projectDir, "production-review.md")}`);
}

main();
