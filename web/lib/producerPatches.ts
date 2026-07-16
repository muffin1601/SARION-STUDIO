import type { ProjectConfig } from "@engine/types";
import type { CopilotAction } from "@engine/copilot/types";
import type { ProducerFinding } from "./producerAnalysis";

const ALT_CAMERA_TYPES = ["push", "pull", "orbit", "pan", "tracking", "zoom", "shake", "focus", "static"] as const;
const ALT_TRANSITIONS = ["fadeIn", "slideUp", "pop", "swipeLeft", "maskReveal"];

/**
 * Deterministically maps a `ProducerFinding` to real, already-whitelisted `CopilotAction`s
 * (the exact same action types/patch keys `ActionPlanner`/`copilotExecutor` already
 * validate and execute for the Copilot chat) — no new patch/action taxonomy. Returns an
 * empty array when a finding has no safe, deterministic auto-fix (e.g. brand violations
 * are qualitative — flagged for review, never auto-patched).
 */
export function findingToActions(finding: ProducerFinding, config: ProjectConfig): CopilotAction[] {
  if (finding.positive) return [];

  switch (finding.category) {
    case "caption_density": {
      const sceneId = finding.affectedSceneIds[0];
      const scene = config.scenes.find((s) => s.id === sceneId);
      if (!scene) return [];
      return [{ type: "updateScene", sceneId, patch: { durationFrames: Math.round(scene.durationFrames * 1.25) } }];
    }

    case "visual_variety": {
      const sceneId = finding.affectedSceneIds[0];
      const scene = config.scenes.find((s) => s.id === sceneId);
      if (!scene?.motionDirective) return [];
      return [
        {
          type: "updateScene",
          sceneId,
          patch: { motionDirective: { ...scene.motionDirective, motion: { ...scene.motionDirective.motion, intensity: "bold" } } },
        },
      ];
    }

    case "camera_repetition": {
      const sceneId = finding.affectedSceneIds[finding.affectedSceneIds.length - 1];
      const scene = config.scenes.find((s) => s.id === sceneId);
      if (!scene?.motionDirective) return [];
      const alt = ALT_CAMERA_TYPES.find((t) => t !== scene.motionDirective!.camera.type) ?? "push";
      return [
        {
          type: "updateScene",
          sceneId,
          patch: { motionDirective: { ...scene.motionDirective, camera: { ...scene.motionDirective.camera, type: alt } } },
        },
      ];
    }

    case "transition_repetition": {
      // Vary every scene after the first — the first scene's transition is intentionally
      // left alone (it's the hook's entrance, already covered by the hook finding).
      return config.scenes.slice(1).map((scene, i) => ({
        type: "updateScene" as const,
        sceneId: scene.id,
        patch: { transitionInPresetId: ALT_TRANSITIONS[i % ALT_TRANSITIONS.length] },
      }));
    }

    case "cta_position": {
      const ctaId = finding.affectedSceneIds[0];
      if (!config.scenes.some((s) => s.id === ctaId)) return [];
      const orderedSceneIds = [...config.scenes.filter((s) => s.id !== ctaId).map((s) => s.id), ctaId];
      return [{ type: "reorderScenes", orderedSceneIds }];
    }

    case "hook":
    case "brand_consistency":
    default:
      return [];
  }
}
