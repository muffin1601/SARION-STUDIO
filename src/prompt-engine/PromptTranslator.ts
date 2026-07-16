import type { ShotPrompt } from "./types";

/** Formats a structured ShotPrompt into model-shaped prompt strings. Pure string templating —
 * the adapters these would be sent to (`model-adapters/`) aren't wired to a real provider yet,
 * so this only prepares what WOULD be sent, in the two conventional shapes generative image/video
 * tools expect (comma-separated descriptor string + a trailing negative-prompt line). */
export function toImagePromptString(p: ShotPrompt): string {
  return [
    p.subject,
    p.environment,
    p.props.length ? `props: ${p.props.join(", ")}` : null,
    p.lighting,
    p.lens,
    p.composition,
    p.style,
    `color palette: ${p.colorPalette.join(", ")}`,
    `${p.aspectRatio}, ${p.resolution}`,
  ]
    .filter(Boolean)
    .join(", ");
}

export function toVideoPromptString(p: ShotPrompt): string {
  return [
    toImagePromptString(p),
    `camera: ${p.cameraPath}`,
    `movement: ${p.movement}`,
    `emotion: ${p.emotion}`,
    `duration: ${p.durationSeconds}s`,
    `${p.frameRate}fps`,
  ].join(", ");
}

export function negativePromptString(p: ShotPrompt): string {
  return p.negativePrompts.join(", ");
}
