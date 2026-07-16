import type { GenerationRequest } from "./types";

export interface CompiledPrompt {
  requestId: string;
  prompt: string;
  negativePrompt: string;
}

/**
 * Converts a structured `GenerationRequest` into ONE natural-language sentence a real
 * image/video provider expects — the PRD's own example ("Ultra realistic founder working
 * inside a luxury startup office with natural morning light, cinematic 50mm lens..."). Distinct
 * from Phase 3's `PromptTranslator.ts` (comma-tag style, used for the Prompt Preview tab) —
 * this is the provider-facing compiler `AdapterRegistry` calls actually receive.
 */
export function compilePrompt(request: GenerationRequest): CompiledPrompt {
  const subjectClause = request.subject;
  const environmentClause = request.props.length > 0 ? `with ${request.props.join(", ")} visible` : "";
  const lightingClause = `${request.lighting} lighting`;
  const lensClause = `cinematic ${request.lens}`;
  const movementClause = request.movement;
  const emotionClause = `evoking ${request.emotion}`;
  const styleClause = `${request.visualStyle}, ${request.brandStyle}`;
  const techClause = `${request.aspectRatio}, ${request.resolution}, ${request.frameRate}fps`;

  const prompt = [
    `Ultra realistic ${subjectClause}`,
    environmentClause,
    lightingClause,
    lensClause,
    movementClause,
    emotionClause,
    styleClause,
    "highly detailed",
    techClause,
  ]
    .filter(Boolean)
    .join(", ");

  return { requestId: request.id, prompt, negativePrompt: request.negativePrompt };
}
