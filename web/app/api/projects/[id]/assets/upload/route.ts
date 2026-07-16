import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { ASSETS_ROOT, PUBLIC_DIR, STUDIO_ROOT } from "@/lib/engineBridge/paths";
import { projectExists } from "@/lib/engineBridge/projects";
import { createDefaultAssetEngine } from "@engine/asset-engine/AssetEngine";
import { readFormData } from "@/lib/http";
import { projectDir, projectPublicDir } from "@/lib/engineBridge/paths";
import { readAssetChecklist, readChecklistStatus, updateChecklistItemStatus } from "@/lib/engineBridge/assetChecklist";
import { validateUploadedAsset, readImageDimensions, readPngHasAlpha, hashFile, findDuplicateWarning } from "@engine/asset-engine/AssetValidator";
import { probeVideo } from "@/lib/engineBridge/videoProbe";

const VIDEO_EXTENSIONS = new Set(["mp4", "mov", "webm"]);

const CATEGORIES = new Set([
  "logos", "3d", "icons", "backgrounds", "glass", "devices", "charts", "money", "particles", "lottie", "videos", "music", "sfx", "fonts", "branding",
]);
const STYLES = new Set([
  "flat", "glass", "3d", "dark", "light", "white", "black", "neon", "minimal", "luxury", "cyberpunk", "apple", "sarion",
]);
// Image-only for now — an uploaded 3D/realistic render is still a raster file (a real .glb/.fbx
// model importer is a separate, larger feature this route doesn't claim to solve).
const ALLOWED_EXT = new Set(["svg", "png", "webp"]);

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 40) || "asset";
}

interface AssetVariant {
  style: string;
  format: string;
  file: string;
  transparent?: boolean;
}
interface AssetMetadataFile {
  id: string;
  name: string;
  category: string;
  tags: string[];
  keywords: string[];
  colors: string[];
  themes: string[];
  author: string;
  license: string;
  priority: number;
  quality: string;
  variants: AssetVariant[];
}

/**
 * Real, additive asset ingestion — no engine (AssetEngine/AssetScanner/AssetIndexer) is
 * modified. This route only does what a human would do manually today (per the Asset
 * Engine's own contract): write files into `assets/<category>/<id>/` + the mirrored
 * `public/assets/<category>/<id>/`, write a `metadata.json` matching `AssetMetadata.ts`'s
 * schema, then call the real `reindex()` so `AssetScanner`/`buildAssetIndex` picks it up —
 * the exact mechanism already used for every built-in asset.
 */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  if (!projectExists(params.id)) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const parsed = await readFormData(req);
  if (!parsed.ok) return parsed.response;
  const formData = parsed.data;
  const file = formData.get("file");
  const name = formData.get("name");
  const category = formData.get("category");
  const style = formData.get("style");
  const checklistItemId = formData.get("checklistItemId");

  if (!(file instanceof File)) return NextResponse.json({ error: "No file provided (expected multipart field 'file')" }, { status: 400 });

  // Asset Director checklist upload — a project-scoped file (any format the item accepts,
  // not just the svg/png/webp the shared Asset Library indexes) tied to one checklist item.
  // Bypasses the global AssetEngine library entirely: this is a production asset for THIS
  // project's render, not a reusable library entry.
  if (typeof checklistItemId === "string" && checklistItemId) {
    const checklist = readAssetChecklist(params.id);
    const item = checklist?.items.find((i) => i.id === checklistItemId);
    if (!item) return NextResponse.json({ error: `Checklist item "${checklistItemId}" not found` }, { status: 404 });

    const ext = (file.name.split(".").pop() ?? "").toLowerCase();
    const checklistAssetsDir = path.join(projectDir(params.id), "checklist-assets");
    const publicChecklistAssetsDir = path.join(projectPublicDir(params.id), "checklist-assets");
    fs.mkdirSync(checklistAssetsDir, { recursive: true });
    fs.mkdirSync(publicChecklistAssetsDir, { recursive: true });

    const fileName = `${checklistItemId}.${ext}`;
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const filePath = path.join(checklistAssetsDir, fileName);
    fs.writeFileSync(filePath, buffer);
    fs.writeFileSync(path.join(publicChecklistAssetsDir, fileName), buffer);

    const publicPath = `projects/${params.id}/checklist-assets/${fileName}`;
    const dims = readImageDimensions(buffer, ext);
    const isVideo = VIDEO_EXTENSIONS.has(ext);
    const videoMeta = isVideo ? await probeVideo(filePath) : null;
    const validation = validateUploadedAsset(filePath, item, {
      format: ext,
      sizeBytes: buffer.byteLength,
      width: dims?.width ?? videoMeta?.width,
      height: dims?.height ?? videoMeta?.height,
      durationSeconds: videoMeta?.durationSeconds,
      codec: videoMeta?.codec,
      hasAlpha: ext === "png" ? readPngHasAlpha(buffer) ?? undefined : undefined,
      unreadable: videoMeta?.unreadable,
    });

    // Duplicate detection across the rest of this project's already-uploaded checklist assets.
    const priorStatus = readChecklistStatus(params.id);
    const priorHashes: Record<string, string> = {};
    Object.entries(priorStatus).forEach(([id, s]) => {
      if (s.status === "uploaded" && s.uploadedAssetRef) {
        const priorFile = path.join(checklistAssetsDir, path.basename(s.uploadedAssetRef.publicPath));
        if (fs.existsSync(priorFile)) priorHashes[id] = hashFile(priorFile);
      }
    });
    const dupeWarning = findDuplicateWarning(hashFile(filePath), priorHashes, checklistItemId);
    if (dupeWarning) validation.warnings.push(dupeWarning);

    updateChecklistItemStatus(params.id, checklistItemId, {
      status: "uploaded",
      uploadedAssetRef: { category: item.category, id: checklistItemId, publicPath },
      validation,
    });

    return NextResponse.json({ asset: { id: checklistItemId, name: item.name, publicPath }, validation });
  }

  if (typeof name !== "string" || !name.trim()) return NextResponse.json({ error: '"name" is required' }, { status: 400 });
  if (typeof category !== "string" || !CATEGORIES.has(category)) {
    return NextResponse.json({ error: `"category" must be one of: ${[...CATEGORIES].join(", ")}` }, { status: 400 });
  }
  const resolvedStyle = typeof style === "string" && STYLES.has(style) ? style : category === "3d" ? "3d" : "flat";

  const ext = (file.name.split(".").pop() ?? "").toLowerCase();
  if (!ALLOWED_EXT.has(ext)) {
    return NextResponse.json({ error: `Unsupported file type ".${ext}" — use svg, png, or webp` }, { status: 400 });
  }

  let id = slugify(name);
  const categoryDir = path.join(ASSETS_ROOT, category);
  if (fs.existsSync(path.join(categoryDir, id)) && !fs.existsSync(path.join(categoryDir, id, "metadata.json"))) {
    // A same-named non-asset dir exists — vanishingly unlikely, but don't silently collide.
    id = `${id}-${Date.now().toString(36)}`;
  }

  const assetDir = path.join(categoryDir, id);
  const publicAssetDir = path.join(PUBLIC_DIR, "assets", category, id);
  fs.mkdirSync(assetDir, { recursive: true });
  fs.mkdirSync(publicAssetDir, { recursive: true });

  const fileName = `${resolvedStyle}.${ext}`;
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  fs.writeFileSync(path.join(assetDir, fileName), buffer);
  fs.writeFileSync(path.join(publicAssetDir, fileName), buffer);

  const metadataPath = path.join(assetDir, "metadata.json");
  const existing: AssetMetadataFile | null = fs.existsSync(metadataPath) ? JSON.parse(fs.readFileSync(metadataPath, "utf-8")) : null;

  // Transparency isn't detectable without decoding the image, so it's left unset rather
  // than guessed — AssetResolver/renderer treat a missing `transparent` as "unknown", not false.
  const newVariant: AssetVariant = { style: resolvedStyle, format: ext, file: fileName };
  const nameTokens = name.toLowerCase().split(/\s+/).filter(Boolean);

  const metadata: AssetMetadataFile = existing
    ? { ...existing, variants: [...existing.variants.filter((v) => v.style !== resolvedStyle), newVariant] }
    : {
        id,
        name: name.trim(),
        category,
        tags: [...new Set(["custom", "uploaded", ...nameTokens])],
        keywords: nameTokens,
        colors: [],
        themes: ["custom"],
        author: "User Upload",
        license: "user-provided",
        priority: 5,
        quality: "standard",
        variants: [newVariant],
      };

  fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2));

  // Real reindex — the same call already made on every GET to /assets — so this is
  // immediately searchable, not just written to disk.
  const assetEngine = createDefaultAssetEngine(STUDIO_ROOT);
  assetEngine.reindex();

  return NextResponse.json({ asset: metadata });
}
