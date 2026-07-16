import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import type { ProjectConfig, TranscriptWord } from "../types";
import { ThemeProvider } from "./ThemeContext";
import { Scene } from "./Scene";
import { Captions } from "./Captions";
import { OptionalAudio } from "./OptionalAudio";

/**
 * The single Remotion composition for the entire studio. It renders ANY
 * ProjectConfig — a Short, a Long Form video, any theme/motion pack/caption
 * style combination — with no per-video code. Swap project.config.json,
 * get a different video.
 */
export const GenericComposition: React.FC<{ config: ProjectConfig; transcriptWords: TranscriptWord[] }> = ({
  config,
  transcriptWords,
}) => {
  return (
    <ThemeProvider
      themeId={config.meta.themeId}
      motionPackId={config.meta.motionPackId}
      captionStyleId={config.meta.captionStyleId}
      captionStyleOverride={config.meta.captionStyleOverride}
    >
      <AbsoluteFill style={{ backgroundColor: "black" }}>
        <Audio src={staticFile(config.audio.voiceoverFile)} />
        {config.audio.musicFile && (
          <OptionalAudio
            src={config.audio.musicFile}
            volume={config.audio.musicDucking?.enabled ? config.audio.musicDucking.duckVolume : 0.12}
          />
        )}

        {config.scenes
          .filter((scene) => scene.visible !== false)
          .map((scene) => (
            <Sequence key={scene.id} from={scene.startFrame} durationInFrames={scene.durationFrames}>
              <Scene scene={scene} />
            </Sequence>
          ))}

        {config.audio.sfxCues.map((cue, i) => (
          <Sequence key={i} from={cue.atFrame} durationInFrames={30}>
            <OptionalAudio
              src={cue.file}
              volume={cue.volume}
              fadeInFrames={cue.fadeInFrames}
              fadeOutFrames={cue.fadeOutFrames}
              durationInFrames={30}
            />
          </Sequence>
        ))}

        <Captions words={transcriptWords} fps={config.meta.fps} />
      </AbsoluteFill>
    </ThemeProvider>
  );
};
