"use client";
import type { Layer } from "@engine/types";
import { LabeledSelect } from "./Field";

export function LayerPicker({ layers, layerId, onChange }: { layers: Layer[]; layerId: string; onChange: (id: string) => void }) {
  if (layers.length === 0) return <p className="text-xs text-muted">This scene has no layers.</p>;
  return (
    <LabeledSelect
      label="Layer"
      value={layerId}
      options={layers.map((l) => l.id)}
      onChange={onChange}
    />
  );
}
