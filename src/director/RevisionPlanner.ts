import type { DirectorModeProfile } from "./CreativeDirector";
import type { BeatDirection, CritiqueFinding, DirectorBeatInput, RevisionAction } from "./types";

const TRANSITION_ROTATION = ["maskReveal", "swipeLeft", "flashWhite"];

/**
 * Turns critique findings into concrete, applicable RevisionActions. Scoped
 * deliberately to the fields the Director actually owns (camera language,
 * motion intensity override, typography, transition, and which suggested
 * asset is primary) — it never rewrites a beat's headline, timing, or
 * underlying animation preset, since those are Story/Motion Engine inputs
 * this phase must not mutate. `weak_pacing` and `scene_imbalance` findings
 * are intentionally NOT auto-revised for the same reason (fixing them
 * requires re-timing beats, which belongs to the Story Engine) — they
 * surface in the critique for a human/future phase to act on instead.
 */
export function planRevisions(
  findings: CritiqueFinding[],
  beats: DirectorBeatInput[],
  directions: BeatDirection[],
  mode: DirectorModeProfile
): RevisionAction[] {
  const actions: RevisionAction[] = [];
  const beatById = new Map(beats.map((b) => [b.id, b]));
  const directionById = new Map(directions.map((d) => [d.beatId, d]));

  for (const finding of findings) {
    if (!finding.beatId) continue;
    const beat = beatById.get(finding.beatId);
    const direction = directionById.get(finding.beatId);
    if (!beat || !direction) continue;

    switch (finding.category) {
      case "static_section":
      case "camera_repetition": {
        const nextMove = mode.camera.preferredMoves.find((m) => m !== direction.camera.primaryMove) ?? mode.camera.preferredMoves[0];
        if (nextMove && nextMove !== direction.camera.primaryMove) {
          actions.push({ beatId: beat.id, field: "camera", from: direction.camera.primaryMove, to: nextMove, reason: finding.message });
        }
        break;
      }

      case "weak_hook": {
        actions.push({ beatId: beat.id, field: "camera", from: direction.camera.speed, to: "fast", reason: finding.message });
        break;
      }

      case "repetitive_motion": {
        const boosted = direction.motionIntensityOverride === "bold" ? "standard" : "bold";
        actions.push({ beatId: beat.id, field: "motionIntensity", from: direction.motionIntensityOverride ?? beat.motionIntensity, to: boosted, reason: finding.message });
        break;
      }

      case "too_much_text": {
        const wordCount = beat.headline.split(/\s+/).filter(Boolean).length;
        const relaxedCap = Math.min(10, wordCount);
        if (relaxedCap > direction.typography.maxWordsOnScreen) {
          actions.push({ beatId: beat.id, field: "typography", from: String(direction.typography.maxWordsOnScreen), to: String(relaxedCap), reason: finding.message });
        }
        break;
      }

      case "asset_repetition": {
        if (beat.suggestedAssetNames.length > 1) {
          const currentPrimary = direction.primaryAssetOverride ?? beat.suggestedAssetNames[0];
          const alternate = beat.suggestedAssetNames.find((a) => a !== currentPrimary);
          if (alternate) {
            actions.push({ beatId: beat.id, field: "asset", from: currentPrimary, to: alternate, reason: finding.message });
          }
        }
        break;
      }

      case "weak_cta": {
        if (finding.message.includes("brand violations") && beat.suggestedAssetNames.length) {
          // caller (DirectorEngine) knows the brand logo name; encode intent generically here and let DirectorBridge/DirectorEngine fill it in via a follow-up pass
          actions.push({ beatId: beat.id, field: "asset", from: direction.primaryAssetOverride ?? "", to: "__brand_logo__", reason: finding.message });
        }
        break;
      }

      case "overused_effect": {
        const alt = TRANSITION_ROTATION.find((t) => t !== direction.editing.transitionId) ?? TRANSITION_ROTATION[0];
        actions.push({ beatId: beat.id, field: "transition", from: direction.editing.transitionId, to: alt, reason: finding.message });
        break;
      }

      default:
        break;
    }
  }

  // overused_effect findings often have no beatId (they're video-wide) — pick the most-affected beat to fix
  const videoWideOverused = findings.filter((f) => f.category === "overused_effect" && !f.beatId);
  for (const finding of videoWideOverused) {
    const counts = new Map<string, number>();
    for (const d of directions) counts.set(d.editing.transitionId, (counts.get(d.editing.transitionId) ?? 0) + 1);
    const [dominantTransition] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0] ?? [];
    const target = directions.find((d) => d.editing.transitionId === dominantTransition);
    if (target) {
      const alt = TRANSITION_ROTATION.find((t) => t !== dominantTransition) ?? TRANSITION_ROTATION[0];
      actions.push({ beatId: target.beatId, field: "transition", from: dominantTransition!, to: alt, reason: finding.message });
    }
  }

  return actions;
}

/** Applies a set of RevisionActions to produce a new, revised BeatDirection[] — never mutates the input array. */
export function applyRevisions(directions: BeatDirection[], actions: RevisionAction[], brandLogoAssetName: string): BeatDirection[] {
  const byBeat = new Map(directions.map((d) => [d.beatId, { ...d }]));

  for (const action of actions) {
    const direction = byBeat.get(action.beatId);
    if (!direction) continue;

    switch (action.field) {
      case "camera":
        if (action.to === "fast" || action.to === "medium" || action.to === "slow") {
          direction.camera = { ...direction.camera, speed: action.to };
        } else {
          direction.camera = { ...direction.camera, primaryMove: action.to };
        }
        break;
      case "motionIntensity":
        direction.motionIntensityOverride = action.to as "subtle" | "standard" | "bold";
        break;
      case "typography":
        direction.typography = { ...direction.typography, maxWordsOnScreen: Number(action.to) };
        break;
      case "asset":
        direction.primaryAssetOverride = action.to === "__brand_logo__" ? brandLogoAssetName : action.to;
        break;
      case "transition":
        direction.editing = { ...direction.editing, transitionId: action.to };
        break;
    }

    byBeat.set(action.beatId, direction);
  }

  return directions.map((d) => byBeat.get(d.beatId) ?? d);
}
