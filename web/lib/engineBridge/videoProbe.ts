import { getVideoMetadata } from "@remotion/renderer";

export interface VideoProbeResult {
  durationSeconds?: number;
  codec?: string;
  width?: number;
  height?: number;
  unreadable: boolean;
}

/** Real codec/duration/dimension probing for an uploaded video checklist asset, using
 * `@remotion/renderer`'s existing (already-installed, ffmpeg/ffprobe-backed) getVideoMetadata —
 * zero new dependencies. Never throws: an unreadable/corrupt file becomes `unreadable: true`,
 * surfaced by AssetValidator as a real validation error instead of crashing the upload route. */
export async function probeVideo(filePath: string): Promise<VideoProbeResult> {
  try {
    const meta = await getVideoMetadata(filePath);
    return {
      durationSeconds: meta.durationInSeconds ?? undefined,
      codec: meta.codec,
      width: meta.width,
      height: meta.height,
      unreadable: false,
    };
  } catch {
    return { unreadable: true };
  }
}
