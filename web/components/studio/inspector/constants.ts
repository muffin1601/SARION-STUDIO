// Literal value lists mirroring the real union types in src/motion-engine/types.ts —
// kept here (not derived) because TS unions don't exist at runtime; every value below
// must stay in sync with that file's exact string literals.

export const CAMERA_MOVE_TYPES = [
  "push", "pull", "pan", "tilt", "truck", "pedestal", "orbit", "dolly", "crane", "tracking", "focusPull", "shake", "static",
] as const;

export const STORY_CAMERA_TYPES = ["push", "pull", "orbit", "pan", "tracking", "zoom", "shake", "focus", "static"] as const;

export const CAMERA_SPEEDS = ["slow", "medium", "fast"] as const;
export const MOTION_INTENSITIES = ["subtle", "standard", "bold"] as const;
export const PACE_OPTIONS = ["fast", "medium", "slow"] as const;

export const PARTICLE_TYPES = [
  "dust", "smoke", "fire", "spark", "glow", "confetti", "coins", "dollarBills", "stars", "digitalParticles", "lightRays",
] as const;

export const LIGHT_TYPES = ["ambient", "spot", "directional", "rim", "glow", "bloom", "gradient", "highlight"] as const;

export const EFFECT_TYPES = [
  "lensFlare", "chromaticAberration", "bloom", "noise", "filmGrain", "vignette", "lightLeak", "glitch", "glassRefraction", "shadow",
] as const;

export const DEPTH_LAYERS = ["near", "mid", "far"] as const;

export const ANIMATION_PRESET_IDS = [
  "fadeIn", "slideUp", "pop", "bounce", "elastic", "scaleGlowPop", "shakePop", "flipIn",
  "overshoot", "explosion", "breathe", "punchZoom", "swipeLeft", "flashWhite", "maskReveal",
] as const;

export const SCENE_ROLES = ["hook", "problem", "explanation", "demo", "comparison", "proof", "cta"] as const;
