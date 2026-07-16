/**
 * The AI Asset Director's checklist schema — one item per real production need
 * derived from the script's story beats. Distinct from `AssetMetadata.ts`'s
 * `AssetCategory` (the indexed library's taxonomy): a checklist item describes
 * a *need*, not a library entry, and spans categories the render engine has no
 * `LayerType` for yet (b-roll, overlays, transitions, etc.) alongside the ones
 * it does (logo, icon, chart).
 */

export type ChecklistCategory =
  | "background_video"
  | "broll"
  | "logo"
  | "screenshot"
  | "ui_element"
  | "icon"
  | "chart"
  | "animation"
  | "sfx"
  | "music"
  | "image"
  | "overlay"
  | "mask"
  | "transition"
  | "lower_third"
  | "cta"
  | "branding"
  | "motion_graphic"
  | "character"
  | "stock_footage";

export const CHECKLIST_CATEGORIES: ChecklistCategory[] = [
  "background_video",
  "broll",
  "logo",
  "screenshot",
  "ui_element",
  "icon",
  "chart",
  "animation",
  "sfx",
  "music",
  "image",
  "overlay",
  "mask",
  "transition",
  "lower_third",
  "cta",
  "branding",
  "motion_graphic",
  "character",
  "stock_footage",
];

export type ChecklistOrientation = "landscape" | "portrait" | "square" | "any";
export type ChecklistQuality = "4K" | "1080p" | "any";

export interface ChecklistItem {
  id: string;
  beatId: string;
  sceneIndex: number; // 1-based
  category: ChecklistCategory;
  name: string;
  purpose: string;
  description: string;
  searchKeywords: string[];
  aiPrompt: string;
  style: string[];
  orientation: ChecklistOrientation;
  quality: ChecklistQuality;
  acceptedFormats: string[];
  durationSeconds?: number;
  appearsAtSeconds: number;
  required: boolean;
  alternatives?: string[];
}

export interface AssetChecklist {
  generatedAt: string;
  items: ChecklistItem[];
}

export type ChecklistItemStatusValue = "missing" | "uploaded" | "skipped";

export interface ChecklistValidationResult {
  errors: string[];
  warnings: string[];
}

export interface ChecklistItemStatus {
  status: ChecklistItemStatusValue;
  uploadedAssetRef?: { category: string; id: string; publicPath: string };
  validation?: ChecklistValidationResult;
  updatedAt: string;
}

export type ChecklistStatusMap = Record<string, ChecklistItemStatus>;

/** True if this item still blocks render — required and not resolved. A required item that
 * was uploaded but failed validation (wrong format/corrupt/etc.) still blocks: presence alone
 * isn't resolution — an unusable file uploaded against a required slot must not silently clear
 * the gate (real gap found in the Phase 1 verification pass: a PNG uploaded where mp4 was
 * required previously counted as "resolved"). Only skipped items and cleanly-uploaded items
 * (no validation errors) count as resolved. */
export function isBlocking(item: ChecklistItem, status: ChecklistStatusMap): boolean {
  if (!item.required) return false;
  const entry = status[item.id];
  if (!entry || entry.status === "missing") return true;
  if (entry.status === "skipped") return false;
  // status === "uploaded"
  return (entry.validation?.errors.length ?? 0) > 0;
}
