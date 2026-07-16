import type { DirectorModeProfile } from "./CreativeDirector";
import type { AudioDirection, DirectorBeatInput, SFXPlacement } from "./types";

const IMPACT_PURPOSES = new Set(["hook", "proof", "cta"]);
const HIGH_ENERGY_EMOTIONS = new Set(["excitement", "urgency", "surprise", "fear"]);

/**
 * Directs the audio layer: a per-second music energy curve (baseline set by
 * the director mode, modulated by each beat's own emotional intensity), SFX
 * placement (impacts on hook/proof/cta beats, whooshes on ordinary cuts),
 * silence moments right before a high-intensity beat (a beat of quiet makes
 * the next beat's impact land harder — a real editing technique, not a gap),
 * and beat drops aligned to the video's highest-energy moments.
 */
export function directAudio(beats: DirectorBeatInput[], mode: DirectorModeProfile): AudioDirection {
  const musicEnergyCurve: Array<{ second: number; energy: number }> = [];
  const sfxPlacements: SFXPlacement[] = [];
  const silenceMoments: number[] = [];
  const beatDrops: number[] = [];

  beats.forEach((beat, i) => {
    const energy = Math.max(0, Math.min(1, mode.audio.baseEnergy + beat.intensity * 0.35));
    musicEnergyCurve.push({ second: Number(beat.start.toFixed(2)), energy: Number(energy.toFixed(3)) });

    const isHighEnergyMoment = IMPACT_PURPOSES.has(beat.purpose) || HIGH_ENERGY_EMOTIONS.has(beat.dominantEmotion);

    if (isHighEnergyMoment) {
      sfxPlacements.push({ atSecond: Number(beat.start.toFixed(2)), type: mode.audio.impactStyle === "punchy" ? "impact" : "pop" });
      beatDrops.push(Number(beat.start.toFixed(2)));

      // a brief silence right before a high-energy beat (not the very first beat, nothing to contrast against yet)
      if (i > 0) {
        const silenceAt = Math.max(0, beat.start - 0.3);
        silenceMoments.push(Number(silenceAt.toFixed(2)));
        sfxPlacements.push({ atSecond: Number(silenceAt.toFixed(2)), type: "silence_cut" });
      }
    } else {
      sfxPlacements.push({ atSecond: Number(beat.start.toFixed(2)), type: "whoosh" });
    }

    // a riser into any beat immediately preceding a high-energy one — builds anticipation
    const nextBeat = beats[i + 1];
    if (nextBeat && IMPACT_PURPOSES.has(nextBeat.purpose) && !IMPACT_PURPOSES.has(beat.purpose)) {
      sfxPlacements.push({ atSecond: Number((beat.end - 0.4).toFixed(2)), type: "riser" });
    }
  });

  return { musicEnergyCurve, sfxPlacements, silenceMoments, beatDrops };
}
