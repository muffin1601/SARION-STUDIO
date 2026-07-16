"use client";
import { useEditorStore } from "@/lib/stores/editorStore";
import { Playhead } from "./Playhead";

/**
 * Isolates the `currentFrame` subscription to this one leaf component. `currentFrame`
 * changes on every playback tick and every scrub — subscribing to it at the `BottomTimeline`
 * level would re-render the entire scene/layer/audio track tree (every `SceneClip`) on every
 * frame, since none of those components are memoized. Reading it only here means a frame
 * tick re-renders just the playhead line, not the whole timeline.
 */
export function PlayheadTrack({ pxPerFrame, trackAreaHeight }: { pxPerFrame: number; trackAreaHeight: number }) {
  const currentFrame = useEditorStore((s) => s.currentFrame);
  return <Playhead frame={currentFrame} pxPerFrame={pxPerFrame} trackAreaHeight={trackAreaHeight} />;
}
