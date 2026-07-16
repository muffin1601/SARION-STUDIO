"use client";
import type { Scene } from "@engine/types";
import { useEditorStore } from "@/lib/stores/editorStore";

/** Layer-scoped tabs (Motion/Animation/Assets) need a specific layer within the selected
 * scene — reuses the same `selectedLayerId` the timeline's Layers track already writes to. */
export function useSelectedLayer(scene: Scene | null) {
  const selectedLayerId = useEditorStore((s) => s.selectedLayerId);
  const selectLayer = useEditorStore((s) => s.selectLayer);
  const layers = scene?.layers ?? [];
  const layer = layers.find((l) => l.id === selectedLayerId) ?? layers[0] ?? null;
  return { layer, layers, selectLayerId: selectLayer };
}
