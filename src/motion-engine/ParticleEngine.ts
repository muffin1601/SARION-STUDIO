import { positionAtTime } from "./PhysicsEngine";
import type { ParticleEmitterConfig, ParticleInstance, ParticleType } from "./types";

/** Deterministic pseudo-random in [0,1) from an integer seed — NOT Math.random, so re-evaluating the same (particle, frame) always agrees, which Remotion's renderer requires. */
function hash(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

const TYPE_PROFILE: Record<
  ParticleType,
  { speedMultiplier: number; gravity: number; drag: number; life: number; sizeRange: [number, number] }
> = {
  dust: { speedMultiplier: 0.2, gravity: 0, drag: 0.02, life: 6, sizeRange: [1, 3] },
  smoke: { speedMultiplier: 0.4, gravity: -20, drag: 0.3, life: 3, sizeRange: [10, 30] },
  fire: { speedMultiplier: 0.8, gravity: -180, drag: 0.5, life: 1, sizeRange: [4, 10] },
  spark: { speedMultiplier: 1.6, gravity: 300, drag: 0.1, life: 0.8, sizeRange: [1, 3] },
  glow: { speedMultiplier: 0.1, gravity: 0, drag: 0.05, life: 2, sizeRange: [6, 16] },
  confetti: { speedMultiplier: 1.0, gravity: 500, drag: 0.15, life: 2.2, sizeRange: [4, 8] },
  coins: { speedMultiplier: 0.9, gravity: 900, drag: 0.05, life: 1.6, sizeRange: [10, 18] },
  dollarBills: { speedMultiplier: 0.7, gravity: 400, drag: 0.2, life: 2.2, sizeRange: [20, 34] },
  stars: { speedMultiplier: 0.05, gravity: 0, drag: 0.01, life: 4, sizeRange: [2, 5] },
  digitalParticles: { speedMultiplier: 0.5, gravity: 0, drag: 0.08, life: 3, sizeRange: [2, 4] },
  lightRays: { speedMultiplier: 0, gravity: 0, drag: 0, life: 999, sizeRange: [2, 6] },
};

/**
 * Computes every particle instance's position/rotation/scale/opacity at a
 * given frame. Each particle gets its own deterministic seed (derived from
 * the emitter seed + particle index) so its launch angle/speed/size/phase
 * are stable across re-renders, while still looking organically varied
 * across the `count` particles in the emitter.
 */
export function evaluateEmitter(config: ParticleEmitterConfig, frame: number, fps: number): ParticleInstance[] {
  const profile = TYPE_PROFILE[config.type];
  const instances: ParticleInstance[] = [];

  for (let i = 0; i < config.count; i++) {
    const seed = config.seed * 1000 + i;
    const angleJitter = (hash(seed) - 0.5) * config.spreadDegrees;
    const angle = ((-90 + angleJitter) * Math.PI) / 180; // -90 = straight up in screen space
    const speed = config.speed * profile.speedMultiplier * (0.6 + hash(seed + 1) * 0.8);
    const launchDelay = hash(seed + 2) * profile.life * 0.5; // stagger emission across the emitter's lifetime
    const t = Math.max(0, frame / fps - launchDelay);
    const lifeProgress = Math.min(1, t / profile.life);

    if (t <= 0) {
      instances.push({ id: i, x: config.originX, y: config.originY, rotation: 0, scale: 0, opacity: 0 });
      continue;
    }

    const offset = positionAtTime(
      { mass: 1, velocity: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed, z: 0 }, drag: profile.drag, elasticity: 0.4, gravity: profile.gravity },
      t
    );

    const size = profile.sizeRange[0] + hash(seed + 3) * (profile.sizeRange[1] - profile.sizeRange[0]);
    const rotationSpeed = (hash(seed + 4) - 0.5) * 360;
    const fadeOut = config.type === "lightRays" ? 1 : Math.max(0, 1 - lifeProgress);
    const fadeIn = Math.min(1, t / 0.15);

    instances.push({
      id: i,
      x: config.originX + offset.x / 10, // px offset converted to a percent-scale nudge; caller composites against actual frame size
      y: config.originY + offset.y / 10,
      rotation: config.type === "lightRays" ? angleJitter : t * rotationSpeed,
      scale: (size / 20) * fadeIn,
      opacity: Math.min(fadeIn, fadeOut),
    });
  }

  return instances;
}

/** Named emitter presets matching the mission's particle vocabulary — reasonable defaults, all overridable. */
export function emitterPreset(type: ParticleType, seed: number, color: string, originX = 50, originY = 50): ParticleEmitterConfig {
  const countByType: Partial<Record<ParticleType, number>> = {
    dust: 40, smoke: 12, fire: 20, spark: 24, glow: 10, confetti: 30, coins: 14, dollarBills: 8, stars: 25, digitalParticles: 35, lightRays: 6,
  };
  return {
    type,
    count: countByType[type] ?? 20,
    originX,
    originY,
    spreadDegrees: type === "lightRays" ? 360 : 60,
    speed: 120,
    color,
    seed,
  };
}
