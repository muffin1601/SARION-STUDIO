import fs from "fs";
import crypto from "crypto";
import type { ChecklistItem, ChecklistValidationResult } from "./AssetChecklist";

export interface UploadedFileMeta {
  format: string; // lowercase extension, no dot
  sizeBytes: number;
  /** Only known when the caller can cheaply determine it (e.g. an SVG's viewBox) — no image/video
   * decoding library is added for this MVP, so this is best-effort and often absent. */
  width?: number;
  height?: number;
  /** Video-only, from `@remotion/renderer`'s getVideoMetadata (Node-side, called by the upload
   * route — this file stays dependency-light and only consumes the result). */
  durationSeconds?: number;
  codec?: string;
  /** Explicitly `undefined` = unknown (never probed/not applicable), not "no alpha". */
  hasAlpha?: boolean;
  /** Set by the upload route when video metadata probing threw (corrupt/unreadable file). */
  unreadable?: boolean;
}

const REQUIRES_TRANSPARENCY: ReadonlySet<string> = new Set(["logo", "icon", "overlay", "mask", "branding", "lower_third", "cta"]);
const SUPPORTED_VIDEO_CODECS: ReadonlySet<string> = new Set(["h264", "h265", "hevc", "vp8", "vp9", "av1"]);

/**
 * Best-effort pre-render validation of an uploaded checklist asset. Never blocks the upload
 * itself (the file is already written by the time this runs) — only surfaces warnings/errors
 * for the UI, and for the render gate (`isBlocking` still governs export). Real watermark
 * detection needs a vision model or perceptual hashing service this repo doesn't have yet —
 * intentionally NOT implemented here rather than faked.
 */
export function validateUploadedAsset(filePath: string, item: ChecklistItem, meta: UploadedFileMeta): ChecklistValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (item.acceptedFormats.length > 0 && !item.acceptedFormats.includes(meta.format.toLowerCase())) {
    errors.push(`Expected one of: ${item.acceptedFormats.join(", ")} — got ".${meta.format}".`);
  }

  if (meta.width && meta.height) {
    const ratio = meta.width / meta.height;
    const isLandscape = ratio > 1.15;
    const isPortrait = ratio < 0.87;
    const isSquare = !isLandscape && !isPortrait;
    const orientationMatches =
      item.orientation === "any" ||
      (item.orientation === "landscape" && isLandscape) ||
      (item.orientation === "portrait" && isPortrait) ||
      (item.orientation === "square" && isSquare);
    if (!orientationMatches) {
      warnings.push(`Expected ${item.orientation} orientation but the file is ${meta.width}x${meta.height}.`);
    }

    if (item.quality === "4K" && meta.width < 3840 && meta.height < 3840) {
      warnings.push(`4K was requested but the file is only ${meta.width}x${meta.height}.`);
    } else if (item.quality === "1080p" && meta.width < 1920 && meta.height < 1920) {
      warnings.push(`1080p was requested but the file is only ${meta.width}x${meta.height}.`);
    }
  }

  if (meta.sizeBytes === 0) {
    errors.push("Uploaded file is empty.");
  }

  if (meta.unreadable) {
    errors.push("Could not read this file — it may be corrupt or in an unsupported codec/container.");
  }

  if (meta.durationSeconds !== undefined && item.durationSeconds !== undefined) {
    const delta = Math.abs(meta.durationSeconds - item.durationSeconds);
    if (delta > Math.max(2, item.durationSeconds * 0.5)) {
      warnings.push(`Expected roughly ${item.durationSeconds}s but the file is ${meta.durationSeconds.toFixed(1)}s.`);
    }
  }

  if (meta.codec && !SUPPORTED_VIDEO_CODECS.has(meta.codec.toLowerCase())) {
    warnings.push(`Codec "${meta.codec}" is unusual for web playback — h264 is the safest choice.`);
  }

  if (meta.hasAlpha === false && REQUIRES_TRANSPARENCY.has(item.category)) {
    warnings.push(`This asset category usually needs a transparent background, but the uploaded file has none.`);
  }

  return { errors, warnings };
}

/** Dependency-free width/height sniffing for the three raster formats checklist uploads
 * actually use — reads only the fixed-offset header bytes each format defines, never decodes
 * pixel data. Returns null for formats this doesn't understand (svg is vector/no fixed size,
 * mp4/mp3/wav need a real demuxer this repo doesn't have) rather than guessing. */
export function readImageDimensions(buffer: Buffer, ext: string): { width: number; height: number } | null {
  try {
    if (ext === "png" && buffer.length >= 24 && buffer.toString("hex", 0, 8) === "89504e470d0a1a0a") {
      return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
    }
    if ((ext === "jpg" || ext === "jpeg") && buffer.length > 4 && buffer[0] === 0xff && buffer[1] === 0xd8) {
      let offset = 2;
      while (offset < buffer.length - 9) {
        if (buffer[offset] !== 0xff) {
          offset++;
          continue;
        }
        const marker = buffer[offset + 1];
        // SOF0-SOF3/SOF5-SOF7/SOF9-SOF11/SOF13-SOF15 markers carry the frame's real dimensions.
        if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
          return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7) };
        }
        const segmentLength = buffer.readUInt16BE(offset + 2);
        offset += 2 + segmentLength;
      }
      return null;
    }
    if (ext === "webp" && buffer.length >= 30 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") {
      const format = buffer.toString("ascii", 12, 16);
      if (format === "VP8 ") {
        return { width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff };
      }
      if (format === "VP8X") {
        return { width: (buffer.readUIntLE(24, 3) + 1), height: (buffer.readUIntLE(27, 3) + 1) };
      }
    }
    return null;
  } catch {
    return null;
  }
}

/** PNG color-type byte (IHDR offset 25 — same chunk `readImageDimensions` already decodes) —
 * 4 (grayscale+alpha) and 6 (truecolor+alpha) carry a real alpha channel; 0/2/3 don't (a type-3
 * indexed PNG *can* carry a tRNS chunk for partial transparency, but that's rare enough not to
 * misreport "no alpha" as an error rather than a soft warning — deliberately conservative). */
export function readPngHasAlpha(buffer: Buffer): boolean | null {
  if (buffer.length < 26 || buffer.toString("hex", 0, 8) !== "89504e470d0a1a0a") return null;
  const colorType = buffer[25];
  return colorType === 4 || colorType === 6;
}

/** SHA-256 of the file contents — used to flag when the same file is reused across multiple
 * checklist items in the same project (a real duplicate-asset problem, not a false positive
 * from similarly-named files). */
export function hashFile(filePath: string): string {
  const buffer = fs.readFileSync(filePath);
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

export function findDuplicateWarning(hash: string, otherHashes: Record<string, string>, currentItemId: string): string | null {
  const dupeItemId = Object.entries(otherHashes).find(([itemId, h]) => itemId !== currentItemId && h === hash)?.[0];
  return dupeItemId ? `This exact file is already used for another checklist item ("${dupeItemId}") — consider using a different asset.` : null;
}
