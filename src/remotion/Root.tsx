import React from "react";
import { Composition } from "remotion";
import { GenericComposition } from "./GenericComposition";
import { frameSize } from "../types";
import projectConfig from "../../projects/sarion-ai-comparison/project.config.json";
import transcriptWords from "../../projects/sarion-ai-comparison/transcript.json";
import { CinematicDemo } from "../motion-engine/demo/CinematicDemo";

// Multi-project support: each project folder under /projects gets one entry
// here (a config import + a Composition). The wizard UI (future phase) will
// generate these imports; nothing about Scene/LayerRenderer/Captions changes
// when a new project is added.
const PROJECTS = [{ id: "sarion-ai-comparison", config: projectConfig, transcript: transcriptWords }];

export const Root: React.FC = () => {
  return (
    <>
      {PROJECTS.map(({ id, config, transcript }) => {
        const { width, height } = frameSize(config.meta as any);
        const lastScene = config.scenes[config.scenes.length - 1];
        const durationInFrames = lastScene.startFrame + lastScene.durationFrames;
        return (
          <Composition
            key={id}
            id={id}
            component={GenericComposition}
            durationInFrames={durationInFrames}
            fps={config.meta.fps}
            width={width}
            height={height}
            defaultProps={{ config: config as any, transcriptWords: transcript as any }}
          />
        );
      })}
      {/* Additive Motion Engine proof-of-integration — does not touch the PROJECTS loop above. */}
      <Composition id="motion-engine-demo" component={CinematicDemo} durationInFrames={150} fps={30} width={1080} height={1920} />
    </>
  );
};
