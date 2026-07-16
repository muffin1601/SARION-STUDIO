import type { LightSource } from "./types";

export interface LightingResult {
  background?: string;
  boxShadow?: string;
  filter?: string;
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

/** Renders a single light source to CSS fragments. Composable — CompositionEngine/MotionEngine merge several of these together. */
export function evaluateLight(light: LightSource, frame: number): LightingResult {
  const intensity = clamp01(light.intensity);

  switch (light.type) {
    case "ambient":
      return { filter: `brightness(${1 + intensity * 0.15})` };

    case "spot": {
      const x = light.x ?? 50;
      const y = light.y ?? 50;
      return {
        background: `radial-gradient(circle at ${x}% ${y}%, ${light.color}${Math.round(intensity * 60).toString(16).padStart(2, "0")} 0%, transparent 60%)`,
      };
    }

    case "directional": {
      const angle = light.angle ?? 45;
      return {
        background: `linear-gradient(${angle}deg, ${light.color}${Math.round(intensity * 40).toString(16).padStart(2, "0")} 0%, transparent 70%)`,
      };
    }

    case "rim":
      return { boxShadow: `0 0 ${20 + intensity * 40}px ${intensity}px ${light.color}` };

    case "glow":
      return { filter: `drop-shadow(0 0 ${12 + intensity * 28}px ${light.color})` };

    case "bloom":
      return { filter: `drop-shadow(0 0 ${8 + intensity * 50}px ${light.color}) brightness(${1 + intensity * 0.2})` };

    case "gradient": {
      const x = light.x ?? 50;
      const y = light.y ?? 50;
      return { background: `radial-gradient(circle at ${x}% ${y}%, ${light.color}22, transparent 70%)` };
    }

    case "highlight": {
      // an animated sweep — a highlight bar that travels across, common in Apple/Linear-style premium UI
      const sweepPosition = ((frame * 1.5) % 200) - 50;
      return {
        background: `linear-gradient(100deg, transparent ${sweepPosition}%, ${light.color}33 ${sweepPosition + 10}%, transparent ${sweepPosition + 20}%)`,
      };
    }

    default:
      return {};
  }
}

/** Merges multiple lights into one composited result — later lights layer on top via CSS multi-background/filter chaining. */
export function composeLighting(lights: LightSource[], frame: number): LightingResult {
  const results = lights.map((l) => evaluateLight(l, frame));
  return {
    background: results.map((r) => r.background).filter(Boolean).join(", ") || undefined,
    boxShadow: results.map((r) => r.boxShadow).filter(Boolean).join(", ") || undefined,
    filter: results.map((r) => r.filter).filter(Boolean).join(" ") || undefined,
  };
}
