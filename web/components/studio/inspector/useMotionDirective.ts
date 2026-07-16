"use client";
import type { MotionDirective } from "@engine/motion-engine/types";
import type { ProjectConfig, Scene } from "@engine/types";
import { api } from "@/lib/api";
import { useEditorStore } from "@/lib/stores/editorStore";
import { useToast } from "@/components/ui/Toast";

/** Shared binding for every motion-engine-backed tab (Camera/Lighting/Effects/Particles/Physics/Depth) —
 * all of them edit sub-fields of the same `Scene.motionDirective`, committed through the same
 * `updateScene` patch action already used by Properties. */
export function useMotionDirective(projectId: string, scene: Scene) {
  const applyConfig = useEditorStore((s) => s.applyConfig);
  const toast = useToast();

  async function commit(directive: MotionDirective) {
    try {
      const { config } = await api.updateScene(projectId, scene.id, { motionDirective: directive });
      applyConfig(config as ProjectConfig);
    } catch (err) {
      toast.push({ variant: "error", title: "Couldn't update motion", description: err instanceof Error ? err.message : undefined });
    }
  }

  function enableMotion() {
    const directive: MotionDirective = {
      camera: { type: "push", speed: "medium" },
      motion: { animationPresetId: "fadeIn", intensity: "standard" },
      pace: "medium",
      durationFrames: scene.durationFrames,
    };
    commit(directive);
  }

  function patch(partial: Partial<MotionDirective>) {
    if (!scene.motionDirective) return;
    commit({ ...scene.motionDirective, ...partial });
  }

  function patchCamera(partial: Partial<MotionDirective["camera"]>) {
    if (!scene.motionDirective) return;
    commit({ ...scene.motionDirective, camera: { ...scene.motionDirective.camera, ...partial } });
  }

  function patchMotion(partial: Partial<MotionDirective["motion"]>) {
    if (!scene.motionDirective) return;
    commit({ ...scene.motionDirective, motion: { ...scene.motionDirective.motion, ...partial } });
  }

  function patchParticleOverride(partial: Partial<NonNullable<MotionDirective["particleOverride"]>>) {
    if (!scene.motionDirective) return;
    commit({ ...scene.motionDirective, particleOverride: { ...scene.motionDirective.particleOverride, ...partial } });
  }

  function patchLightingOverride(partial: Partial<NonNullable<MotionDirective["lightingOverride"]>>) {
    if (!scene.motionDirective) return;
    commit({ ...scene.motionDirective, lightingOverride: { ...scene.motionDirective.lightingOverride, ...partial } });
  }

  function patchPhysicsOverride(partial: Partial<NonNullable<MotionDirective["physicsOverride"]>>) {
    if (!scene.motionDirective) return;
    commit({ ...scene.motionDirective, physicsOverride: { ...scene.motionDirective.physicsOverride, ...partial } });
  }

  function patchDepthOverride(depth: MotionDirective["depthOverride"]) {
    if (!scene.motionDirective) return;
    commit({ ...scene.motionDirective, depthOverride: depth });
  }

  async function patchEffects(effects: ProjectConfig["scenes"][number]["effects"]) {
    try {
      const { config } = await api.updateScene(projectId, scene.id, { effects });
      applyConfig(config as ProjectConfig);
    } catch (err) {
      toast.push({ variant: "error", title: "Couldn't update effects", description: err instanceof Error ? err.message : undefined });
    }
  }

  return {
    directive: scene.motionDirective ?? null,
    enableMotion,
    patch,
    patchCamera,
    patchMotion,
    patchParticleOverride,
    patchLightingOverride,
    patchPhysicsOverride,
    patchDepthOverride,
    patchEffects,
  };
}
