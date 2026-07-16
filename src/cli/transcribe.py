"""
Word-level transcription via faster-whisper. This is the "Step 3: Generate
Transcript" engine — takes a voiceover file, produces transcript.json with
real word timestamps. No manual timing, ever.

Usage:
    python src/cli/transcribe.py <audio-file> <output-json>
"""
import sys
import json
from faster_whisper import WhisperModel


def transcribe(audio_path: str, output_path: str, model_size: str = "small.en"):
    model = WhisperModel(model_size, device="cpu", compute_type="int8")
    segments, _info = model.transcribe(audio_path, word_timestamps=True, language="en")

    words = []
    for seg in segments:
        for w in seg.words:
            words.append({"word": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3)})

    with open(output_path, "w") as f:
        json.dump(words, f, indent=2)

    print(f"Transcribed {len(words)} words -> {output_path}")
    return words


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python transcribe.py <audio-file> <output-json>")
        sys.exit(1)
    transcribe(sys.argv[1], sys.argv[2])
