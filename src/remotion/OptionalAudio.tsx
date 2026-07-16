import React, { useEffect, useState } from "react";
import { Audio, staticFile, continueRender, delayRender, useCurrentFrame, interpolate } from "remotion";

interface Props {
  src: string;
  volume?: number;
  /** Frames to fade in from 0 -> `volume` at the start of this audio's Sequence. */
  fadeInFrames?: number;
  /** Frames to fade out from `volume` -> 0 before the end of this audio's Sequence. */
  fadeOutFrames?: number;
  /** Total duration of the enclosing Sequence — required to compute the fade-out point. */
  durationInFrames?: number;
}

/** Plays an audio asset only if it exists in public/ — missing music/SFX never breaks a render. */
export const OptionalAudio: React.FC<Props> = ({ src, volume = 1, fadeInFrames = 0, fadeOutFrames = 0, durationInFrames }) => {
  const [exists, setExists] = useState<boolean | null>(null);
  const [handle] = useState(() => delayRender(`check-${src}`));
  const frame = useCurrentFrame();

  useEffect(() => {
    let cancelled = false;
    fetch(staticFile(src), { method: "HEAD" })
      .then((res) => {
        if (!cancelled) setExists(res.ok);
      })
      .catch(() => {
        if (!cancelled) setExists(false);
      })
      .finally(() => continueRender(handle));
    return () => {
      cancelled = true;
    };
  }, [src, handle]);

  if (!exists) return null;

  let effectiveVolume = volume;
  if (fadeInFrames > 0) {
    effectiveVolume = Math.min(effectiveVolume, interpolate(frame, [0, fadeInFrames], [0, volume], { extrapolateRight: "clamp" }));
  }
  if (fadeOutFrames > 0 && durationInFrames) {
    const fadeOutStart = durationInFrames - fadeOutFrames;
    effectiveVolume = Math.min(
      effectiveVolume,
      interpolate(frame, [fadeOutStart, durationInFrames], [volume, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
    );
  }

  return <Audio src={staticFile(src)} volume={effectiveVolume} />;
};
