import type { Layer } from "../types";
import type { ShotResolution } from "./AssetPrioritizer";

const USABLE_SOURCES = new Set(["generated_approved", "generated_reused", "visual_memory"]);

/**
 * Turns resolved shot assets into background-zone `Layer`s. Full-frame, not `LayoutPlanner`-
 * placed — these are time-sequenced (one after another within the beat), not space-tiled like
 * checklist zone items, so they always occupy the same box and differ only in when they're
 * visible. Timing is taken directly from each shot's own `SequencedShot.startFrame`/
 * `durationFrames` (already a real, non-overlapping partition of the beat's duration from
 * `ShotSequencer.sequenceShots`) — no new timing math here.
 *
 * Shots resolved to "missing" (or "placeholder", not currently distinguished from missing at the
 * binder level) emit nothing; `AssetResolverReport` is what surfaces that gap to the user.
 */
export function bindGeneratedShotsToScene(shotResolutions: ShotResolution[]): Layer[] {
  return shotResolutions
    .filter((r) => USABLE_SOURCES.has(r.resolved.source) && r.resolved.publicPath)
    .map(({ shot, resolved }) => ({
      id: `generated-${shot.id}`,
      type: "media" as const,
      props: { src: resolved.publicPath, mediaType: "video", volume: 0 },
      transform: { x: 0, y: 0, width: 100, height: 100 },
      startFrame: shot.startFrame,
      durationFrames: shot.durationFrames,
    }));
}
