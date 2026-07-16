import type { DepthConfig, DepthLayer } from "./types";

const LAYER_Z: Record<DepthLayer, number> = { near: 80, mid: 300, far: 700 };

export function depthConfigFor(layer: DepthLayer): DepthConfig {
  return { layer, z: LAYER_Z[layer] };
}

/**
 * True depth system: given a layer's z (larger = farther), computes the
 * perspective-correct scale (near objects render bigger) and a z-index so
 * nearer layers automatically composite in front of farther ones — no
 * manual stacking order needed anywhere that uses this.
 */
export function perspectiveScale(z: number, referenceDistance = 500): number {
  return referenceDistance / (referenceDistance + z);
}

export function zIndexForDepth(z: number): number {
  // invert: smaller z (nearer) -> higher stacking index. Large fixed ceiling
  // keeps this safely above any z-index used elsewhere in the app.
  return Math.round(10000 - z);
}

/** Depth-only blur contribution (before focus-pull is applied) — very far layers get a base soft blur even in deep focus, like atmospheric haze. */
export function depthHazeBlur(z: number, maxZ = 900): number {
  const t = Math.max(0, Math.min(1, z / maxZ));
  return t * t * 2.5; // px, quadratic falloff so near/mid stay crisp
}
