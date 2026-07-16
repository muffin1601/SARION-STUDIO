import type { EffectConfig, EffectType } from "./types";

export interface EffectResult {
  filter?: string;
  background?: string;
  opacity?: number;
}

function hash(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}
function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

/**
 * Post-processing effects layer — lensFlare/chromaticAberration/bloom/noise/
 * filmGrain/vignette/lightLeak/glitch/glassRefraction/shadow. Each is a pure
 * function of (intensity, frame) returning CSS-ready fragments; flicker-type
 * effects (grain, glitch, light leak) use the same deterministic hash as
 * ParticleEngine, never Math.random, so a render is reproducible frame-for-frame.
 */
export function evaluateEffect(effect: EffectConfig, frame: number): EffectResult {
  const intensity = clamp01(effect.intensity);

  switch (effect.type) {
    case "lensFlare": {
      const drift = (frame * 0.3) % 100;
      return { background: `radial-gradient(circle at ${drift}% 30%, rgba(255,255,255,${0.15 * intensity}) 0%, transparent 25%)` };
    }
    case "chromaticAberration":
      return { filter: `drop-shadow(${1 + intensity * 2}px 0 0 rgba(255,0,0,${0.3 * intensity})) drop-shadow(-${1 + intensity * 2}px 0 0 rgba(0,255,255,${0.3 * intensity}))` };
    case "bloom":
      return { filter: `brightness(${1 + intensity * 0.25}) saturate(${1 + intensity * 0.15})` };
    case "noise": {
      const flicker = hash(frame) * intensity * 0.06;
      return { opacity: 1 - flicker };
    }
    case "filmGrain": {
      const grain = hash(frame * 7.13) * intensity * 0.08;
      return { filter: `contrast(${1 + grain}) brightness(${1 - grain / 2})` };
    }
    case "vignette":
      return { background: `radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,${0.55 * intensity}) 100%)` };
    case "lightLeak": {
      const pulse = 0.5 + 0.5 * Math.sin(frame / 24);
      return { background: `linear-gradient(120deg, rgba(255,180,80,${0.12 * intensity * pulse}) 0%, transparent 40%)` };
    }
    case "glitch": {
      const jitter = hash(Math.floor(frame / 3)) > 1 - intensity * 0.15;
      return jitter
        ? { filter: `hue-rotate(${(hash(frame) - 0.5) * 60}deg) saturate(1.5)`, opacity: 0.92 }
        : {};
    }
    case "glassRefraction":
      return { filter: `blur(${0.5 + intensity * 1.5}px) saturate(1.1)` };
    case "shadow":
      return { filter: `drop-shadow(0 ${8 + intensity * 20}px ${10 + intensity * 20}px rgba(0,0,0,${0.35 * intensity}))` };
    default:
      return {};
  }
}

/** Merges multiple effect layers into one composited result, in the given order (later effects layer on top). */
export function composeEffects(effects: EffectConfig[], frame: number): EffectResult {
  const results = effects.map((e) => evaluateEffect(e, frame));
  const filter = results.map((r) => r.filter).filter(Boolean).join(" ");
  const background = results.map((r) => r.background).filter(Boolean).join(", ");
  const opacities = results.map((r) => r.opacity).filter((o): o is number => o !== undefined);
  return {
    filter: filter || undefined,
    background: background || undefined,
    opacity: opacities.length ? Math.min(...opacities) : undefined,
  };
}

export type { EffectType };
