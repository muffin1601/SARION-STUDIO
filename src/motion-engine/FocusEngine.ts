/**
 * Depth-of-field: a layer's blur is a function of how far its z is from the
 * camera's current focusDistance — a simplified circle-of-confusion model.
 * Layers exactly at the focus plane are tack-sharp; blur ramps up the
 * farther a layer sits from that plane, in either direction (in front of or
 * behind focus), which is what makes a rack-focus (FocusEngine driven by a
 * "focus" CameraMove) actually look like one instead of a generic blur fade.
 */
export function depthOfFieldBlur(layerZ: number, focusDistance: number, aperture = 0.06): number {
  const distance = Math.abs(layerZ - focusDistance);
  const blur = distance * aperture;
  return Math.max(0, Math.min(24, blur)); // clamp — a "premium" look stays soft, never an unreadable smear
}

/** Sharpness (0-1, 1 = perfectly in focus) — convenience inverse of depthOfFieldBlur for opacity/contrast pairing. */
export function focusSharpness(layerZ: number, focusDistance: number, aperture = 0.06): number {
  const blur = depthOfFieldBlur(layerZ, focusDistance, aperture);
  return Math.max(0, 1 - blur / 24);
}
