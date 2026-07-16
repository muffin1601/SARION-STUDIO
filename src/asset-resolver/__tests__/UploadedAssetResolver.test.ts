import { describe, it, expect } from "vitest";
import { resolveUploadedBackgroundForBeat } from "../UploadedAssetResolver";
import type { ChecklistItem, ChecklistStatusMap } from "../../asset-engine/AssetChecklist";

function item(id: string, beatId: string, category: ChecklistItem["category"]): ChecklistItem {
  return {
    id, beatId, sceneIndex: 1, category, name: id, purpose: "p", description: "d", searchKeywords: [],
    aiPrompt: "p", style: [], orientation: "portrait", quality: "1080p", acceptedFormats: ["mp4"],
    appearsAtSeconds: 0, required: true,
  };
}

const uploadedStatus = (id: string): ChecklistStatusMap => ({ [id]: { status: "uploaded", uploadedAssetRef: { category: "background_video", id, publicPath: `${id}.mp4` }, updatedAt: "now" } });

describe("UploadedAssetResolver", () => {
  it("resolves a beat's uploaded background_video", () => {
    const items = [item("i1", "beat-1", "background_video")];
    expect(resolveUploadedBackgroundForBeat(items, "beat-1", uploadedStatus("i1"))).toBe("i1.mp4");
  });

  it("resolves a beat's uploaded stock_footage", () => {
    const items = [item("i1", "beat-1", "stock_footage")];
    expect(resolveUploadedBackgroundForBeat(items, "beat-1", uploadedStatus("i1"))).toBe("i1.mp4");
  });

  it("ignores non-background categories and other beats", () => {
    const items = [item("i1", "beat-1", "broll"), item("i2", "beat-2", "background_video")];
    const status: ChecklistStatusMap = { ...uploadedStatus("i1"), ...uploadedStatus("i2") };
    expect(resolveUploadedBackgroundForBeat(items, "beat-1", status)).toBeNull();
  });

  it("returns null when the checklist item exists but nothing was uploaded", () => {
    const items = [item("i1", "beat-1", "background_video")];
    expect(resolveUploadedBackgroundForBeat(items, "beat-1", {})).toBeNull();
  });
});
