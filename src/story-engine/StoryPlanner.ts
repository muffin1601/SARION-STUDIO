import sceneTemplatesJson from "./presets/sceneTemplates.json";
import type { RawBeat } from "./BeatDetector";
import type { Act, NarrativePurpose } from "./types";

interface SceneTemplate {
  id: string;
  name: string;
  purposeSequence: NarrativePurpose[];
}
const TEMPLATES = sceneTemplatesJson as SceneTemplate[];

const ACT_MAP: Record<NarrativePurpose, Act["name"]> = {
  hook: "setup",
  problem: "setup",
  why: "setup",
  proof: "confrontation",
  demo: "confrontation",
  comparison: "confrontation",
  result: "resolution",
  cta: "resolution",
};

/**
 * Groups beats into a classic three-act structure (setup / confrontation /
 * resolution) — the Hollywood-beat-sheet layer on top of the finer-grained
 * per-beat narrative purpose. Consecutive beats mapping to the same act are
 * merged into one Act record.
 */
export function groupIntoActs(beats: RawBeat[]): Act[] {
  const acts: Act[] = [];
  let current: { name: Act["name"]; beatIds: string[]; start: number; end: number } | null = null;

  for (const beat of beats) {
    const actName = ACT_MAP[beat.purpose];
    if (!current || current.name !== actName) {
      if (current) acts.push({ id: `act-${acts.length + 1}`, ...current });
      current = { name: actName, beatIds: [beat.id], start: beat.start, end: beat.end };
    } else {
      current.beatIds.push(beat.id);
      current.end = beat.end;
    }
  }
  if (current) acts.push({ id: `act-${acts.length + 1}`, ...current });

  return acts;
}

/**
 * Picks the closest-matching reusable scene template by comparing the
 * detected purpose sequence against each template's — informational only
 * (labels `story.meta.sceneTemplateId`), it never overrides what
 * NarrativeAnalyzer/BeatDetector actually found in the content.
 */
export function pickSceneTemplate(purposes: NarrativePurpose[]): string {
  let best = { id: "explainer", score: -1 };

  for (const template of TEMPLATES) {
    const score = sequenceOverlap(purposes, template.purposeSequence);
    if (score > best.score) best = { id: template.id, score };
  }

  return best.id;
}

function sequenceOverlap(a: NarrativePurpose[], b: NarrativePurpose[]): number {
  const setB = new Set(b);
  const matches = a.filter((p) => setB.has(p)).length;
  const lengthPenalty = Math.abs(a.length - b.length) * 0.1;
  return matches - lengthPenalty;
}
