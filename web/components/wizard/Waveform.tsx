"use client";
import { useEffect, useRef, useState } from "react";

/** Decodes a real audio file client-side (Web Audio API) and draws its actual peak waveform — not a decorative placeholder. */
export function Waveform({ file, src }: { file?: File; src?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [duration, setDuration] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function draw() {
      const arrayBuffer = file ? await file.arrayBuffer() : src ? await (await fetch(src)).arrayBuffer() : null;
      if (!arrayBuffer || cancelled) return;

      const AudioCtx = window.AudioContext || (window as never as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
      if (cancelled) return;
      setDuration(audioBuffer.duration);

      const canvas = canvasRef.current;
      if (!canvas) return;
      const width = canvas.width;
      const height = canvas.height;
      const ctx2d = canvas.getContext("2d")!;
      ctx2d.clearRect(0, 0, width, height);

      const raw = audioBuffer.getChannelData(0);
      const barCount = Math.floor(width / 3);
      const step = Math.floor(raw.length / barCount);

      for (let i = 0; i < barCount; i++) {
        let peak = 0;
        for (let j = 0; j < step; j++) {
          const sample = Math.abs(raw[i * step + j] ?? 0);
          if (sample > peak) peak = sample;
        }
        const barHeight = Math.max(2, peak * height);
        const gradient = ctx2d.createLinearGradient(0, height, 0, 0);
        gradient.addColorStop(0, "#3EA6FF");
        gradient.addColorStop(1, "#00E5FF");
        ctx2d.fillStyle = gradient;
        ctx2d.fillRect(i * 3, (height - barHeight) / 2, 2, barHeight);
      }

      ctx.close();
    }
    draw();
    return () => {
      cancelled = true;
    };
  }, [file, src]);

  return (
    <div>
      <canvas ref={canvasRef} width={640} height={80} className="w-full h-20 rounded-xl bg-white/5" />
      {duration !== null && (
        <p className="text-xs text-muted mt-1.5">{duration.toFixed(1)}s duration</p>
      )}
    </div>
  );
}
