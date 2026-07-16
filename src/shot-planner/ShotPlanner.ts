import { generateContent } from "../copilot/GeminiProvider";
import { GeminiCallError } from "../copilot/GeminiClient";
import type { CopilotSettings } from "../copilot/types";
import { SHOT_TYPES, suggestShotLanguage, isValidShotType } from "../camera-engine/CameraLanguage";
import { LENS_OPTIONS } from "../camera-engine/LensEngine";
import type { Shot } from "./types";

export interface ShotPlannerBeatInput {
  beatId: string;
  headline: string;
  purpose: string;
  dominantEmotion: string;
  pace: string;
  start: number;
  end: number;
  knownCharacterNames: string[];
  knownEnvironmentNames: string[];
}

type RawShot = Omit<Shot, "id" | "beatId" | "order">;

const SHOT_TYPE_LIST = SHOT_TYPES.join(", ");
const LENS_LIST = LENS_OPTIONS.join(", ");

const SYSTEM_PROMPT = `You are a cinematographer breaking a single video beat into real camera shots — never a
single generic shot per beat. Given one beat's real content (headline, purpose, emotion, pace,
duration) and the production's known characters/environments, output 1-4 shots that would
actually cover this beat the way a professional editor would (e.g. wide establishing, then
medium, then a close-up for emphasis — vary shot type and lens across the list, never repeat the
exact same shotType twice in a row).

Valid "shotType" values ONLY: ${SHOT_TYPE_LIST}.
Valid "lensMm" values ONLY: ${LENS_LIST} (as numbers).

For each shot, output EXACTLY these fields:
- "shotType": one of the valid types above
- "lensMm": one of the valid lens values above (number)
- "movement": short camera movement description (e.g. "slow push", "static", "rack focus")
- "durationSeconds": a number, the shots in a beat's list should roughly sum to the beat's real duration
- "emotion": one short word/phrase
- "composition": one short sentence describing framing/subject placement
- "characterNames": array of names from the given knownCharacterNames this shot features (empty array if none — never invent a new name)
- "environmentName": one name from knownEnvironmentNames, or null if not applicable (never invent a new name)
- "propNames": short array of concrete prop names visible in this shot (may be empty)

Respond with JSON ONLY: { "shots": [ ... ] }. Ground everything in the real beat given — never
invent content the beat doesn't support.`;

function buildPrompt(input: ShotPlannerBeatInput): string {
  const { pool, minShots } = suggestShotLanguage(input.purpose as never, input.dominantEmotion as never, input.pace as never);
  return `BEAT:\n${JSON.stringify(input, null, 2)}\n\nSUGGESTED SHOT POOL (a hint, not a hard requirement): ${pool.join(", ")}\nMINIMUM EXPECTED SHOTS FOR THIS PACE: ${minShots}`;
}

function isValidRawShot(v: unknown): v is RawShot {
  if (!v || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  return (
    isValidShotType(r.shotType) &&
    typeof r.lensMm === "number" &&
    (LENS_OPTIONS as number[]).includes(r.lensMm) &&
    typeof r.movement === "string" &&
    typeof r.durationSeconds === "number" &&
    typeof r.emotion === "string" &&
    typeof r.composition === "string" &&
    Array.isArray(r.characterNames) &&
    (r.environmentName === null || typeof r.environmentName === "string") &&
    Array.isArray(r.propNames)
  );
}

export async function generateShotsForBeat(
  input: ShotPlannerBeatInput,
  settings: Pick<CopilotSettings, "model" | "temperature" | "maxOutputTokens">,
  apiKey: string | undefined
): Promise<Shot[]> {
  if (!apiKey) throw new GeminiCallError(new Error("GEMINI_API_KEY is not set — see src/copilot/README.md."), "missing_key");

  let raw: string;
  try {
    raw = await generateContent({
      apiKey,
      model: settings.model,
      systemInstruction: SYSTEM_PROMPT,
      userMessage: buildPrompt(input),
      temperature: settings.temperature,
      maxOutputTokens: settings.maxOutputTokens,
      jsonMode: true,
    });
  } catch (err) {
    throw new GeminiCallError(err);
  }

  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed.shots) || parsed.shots.length === 0 || !parsed.shots.every(isValidRawShot)) {
    throw new GeminiCallError(new Error("Gemini returned an unexpected shot list shape"), "invalid_response");
  }

  const rawShots = parsed.shots as RawShot[];
  return rawShots.map((s, i) => ({
    id: `${input.beatId}-shot-${i + 1}`,
    beatId: input.beatId,
    order: i,
    ...s,
    // Cross-check against the real known set — never trust a name Gemini might have drifted on.
    characterNames: s.characterNames.filter((n) => input.knownCharacterNames.includes(n)),
    environmentName: s.environmentName && input.knownEnvironmentNames.includes(s.environmentName) ? s.environmentName : null,
  }));
}
