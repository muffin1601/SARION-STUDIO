import type {
  ImageGeneratorAdapter,
  ImageToVideoAdapter,
  TextToVideoAdapter,
  VoiceAdapter,
  MusicAdapter,
  AdapterResult,
} from "./types";

const NOT_CONFIGURED = "No real provider is configured for this adapter yet — Phase 3 ships planning/blueprint output only.";

function notConfigured<T>(): AdapterResult<T> {
  return { status: "not_configured", data: null, reason: NOT_CONFIGURED };
}

export const stubImageGeneratorAdapter: ImageGeneratorAdapter = {
  id: "stub-image-generator",
  async generateImage() {
    return notConfigured();
  },
};

export const stubImageToVideoAdapter: ImageToVideoAdapter = {
  id: "stub-image-to-video",
  async animateImage() {
    return notConfigured();
  },
};

export const stubTextToVideoAdapter: TextToVideoAdapter = {
  id: "stub-text-to-video",
  async generateVideo() {
    return notConfigured();
  },
};

export const stubVoiceAdapter: VoiceAdapter = {
  id: "stub-voice",
  async synthesizeVoice() {
    return notConfigured();
  },
};

export const stubMusicAdapter: MusicAdapter = {
  id: "stub-music",
  async generateMusic() {
    return notConfigured();
  },
};
