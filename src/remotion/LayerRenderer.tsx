import React from "react";
import { Img, OffthreadVideo, useCurrentFrame, interpolate, spring, staticFile, useVideoConfig } from "remotion";
import type { Layer } from "../types";
import { useSarionTheme, fontFamilyFor } from "./ThemeContext";
import { AnimationInterpreter, getPreset } from "./AnimationInterpreter";
import { ParticlesView } from "./ParticlesView";
import { classifyEmphasis } from "../engine/emphasis";
import { evaluateEmitter, emitterPreset } from "../motion-engine/ParticleEngine";
import type { ParticleType } from "../motion-engine/types";

/**
 * `layer.props.assetRef` / `assetRefs` are written by
 * engine/resolveSceneAssets.ts at config-build time (Node, via AssetEngine —
 * fs/path aren't available in the browser bundle Remotion renders with, so
 * the actual "ask the asset engine" call has to happen before this component
 * ever runs). This component never imports AssetEngine and never hardcodes a
 * brand→file mapping — it only ever reads the resolved reference, or falls
 * back to a plain color swatch if the engine returned a placeholder.
 */
interface AssetRef {
  name: string;
  publicPath: string | null;
  colors: string[];
  matchedBy: "user" | "pinned" | "exact" | "search" | "placeholder";
}

function fallbackColor(ref?: AssetRef): string {
  return ref?.colors?.[0] ?? "#3EA6FF";
}

const GlassCard: React.FC<React.PropsWithChildren<{ style?: React.CSSProperties }>> = ({ children, style }) => {
  const { theme } = useSarionTheme();
  return (
    <div
      style={{
        background: theme.colors.surface,
        backdropFilter: `blur(${theme.glass.blur}px)`,
        border: `1px solid rgba(255,255,255,${theme.glass.borderOpacity})`,
        borderRadius: theme.cornerRadius,
        boxShadow: `0 0 60px ${theme.glow.color}`,
        padding: 24,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

const TextLayer: React.FC<{ layer: Layer }> = ({ layer }) => {
  const { theme } = useSarionTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const text = String(layer.props.text ?? "");
  const words = text.split(" ");

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        gap: "0 18px",
        fontFamily: fontFamilyFor(theme, "heading"),
        fontWeight: 800,
        fontSize: 88,
        lineHeight: 1.05,
        textAlign: "center",
      }}
    >
      {words.map((word, i) => {
        const delay = (layer.delayFrames ?? 0) + i * 4;
        const local = frame - delay;
        const enter = spring({ frame: local, fps, config: { damping: 12, stiffness: 200 } });
        const opacity = interpolate(local, [0, 6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        const y = interpolate(enter, [0, 1], [20, 0]);
        const scale = interpolate(enter, [0, 1], [0.8, 1]);
        const isEmphasis = classifyEmphasis(word) !== null;
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              opacity,
              transform: `translateY(${y}px) scale(${scale})`,
              color: isEmphasis ? theme.colors.primary : theme.colors.text,
              textShadow: isEmphasis ? `0 0 24px ${theme.glow.color}` : "0 2px 12px rgba(0,0,0,0.6)",
            }}
          >
            {word}
          </span>
        );
      })}
    </div>
  );
};

const LogoBadgeLayer: React.FC<{ layer: Layer }> = ({ layer }) => {
  const brand = String(layer.props.brand ?? "brand");
  const size = Number(layer.props.size ?? 200);
  const assetRef = layer.props.assetRef as AssetRef | undefined;

  if (assetRef?.publicPath) {
    return (
      <Img
        src={staticFile(assetRef.publicPath)}
        style={{
          width: size,
          height: size,
          borderRadius: size * 0.28,
          filter: `drop-shadow(0 0 ${size * 0.3}px ${fallbackColor(assetRef)}66)`,
        }}
      />
    );
  }

  // Placeholder path — the Asset Engine had nothing for this brand. Never crash: a
  // plain color swatch with the name, exactly the "never crash" fallback contract.
  const color = fallbackColor(assetRef);
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.28,
        background: `linear-gradient(135deg, ${color}, ${color}cc)`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "white",
        fontFamily: "Poppins, Inter, sans-serif",
        fontWeight: 800,
        fontSize: size * 0.15,
        textTransform: "capitalize",
        border: "1px solid rgba(255,255,255,0.25)",
        boxShadow: `0 0 ${size * 0.35}px ${color}66`,
      }}
    >
      {brand}
    </div>
  );
};

const IconCascadeLayer: React.FC<{ layer: Layer }> = ({ layer }) => {
  const brands = (layer.props.brands as string[]) ?? [];
  const assetRefs = (layer.props.assetRefs as AssetRef[] | undefined) ?? [];
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div style={{ display: "flex", justifyContent: "center", gap: 30 }}>
      {brands.map((brand, i) => {
        const delay = i * 12;
        const enter = spring({ frame: frame - delay, fps, config: { damping: 12, stiffness: 180 } });
        const y = interpolate(enter, [0, 1], [120, 0]);
        const opacity = interpolate(enter, [0, 1], [0, 1]);
        return (
          <div key={brand} style={{ transform: `translateY(${y}px)`, opacity }}>
            <LogoBadgeLayer layer={{ ...layer, props: { brand, size: 200, assetRef: assetRefs[i] } }} />
          </div>
        );
      })}
    </div>
  );
};

const ChartLayer: React.FC<{ layer: Layer }> = ({ layer }) => {
  const { theme } = useSarionTheme();
  const brands = (layer.props.brands as string[]) ?? [];
  const assetRefs = (layer.props.assetRefs as AssetRef[] | undefined) ?? [];
  const frame = useCurrentFrame();
  return (
    <div style={{ width: 780 }}>
      {brands.map((brand, i) => {
        const delay = i * 10;
        const targetPct = 70 + ((brands.length - i) * 8);
        const w = interpolate(frame - delay, [0, 25], [0, Math.min(targetPct, 98)], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        return (
          <div key={brand} style={{ marginBottom: 30, display: "flex", alignItems: "center", gap: 16 }}>
            <LogoBadgeLayer layer={{ ...layer, props: { brand, size: 80, assetRef: assetRefs[i] } }} />
            <div style={{ flex: 1 }}>
              <div style={{ background: "rgba(255,255,255,0.1)", borderRadius: 8, height: 20, overflow: "hidden" }}>
                <div
                  style={{
                    width: `${w}%`,
                    height: "100%",
                    background: `linear-gradient(90deg, ${fallbackColor(assetRefs[i])}, ${theme.colors.accent})`,
                    boxShadow: `0 0 12px ${theme.colors.accent}99`,
                  }}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

const ShapeLayer: React.FC<{ layer: Layer }> = ({ layer }) => {
  const { theme } = useSarionTheme();
  const frame = useCurrentFrame();
  if (layer.props.shape === "ring") {
    const cycle = frame % 45;
    const scale = interpolate(cycle, [0, 45], [0.6, 2.2]);
    const opacity = interpolate(cycle, [0, 45], [0.6, 0]);
    return (
      <div
        style={{
          width: 220,
          height: 220,
          borderRadius: "50%",
          border: `2px solid ${theme.colors.accent}`,
          transform: `scale(${scale})`,
          opacity,
        }}
      />
    );
  }
  return null;
};

const VIDEO_EXTENSIONS = new Set(["mp4", "mov", "webm"]);

/**
 * The one generic layer every checklist asset category (that has no bespoke primitive)
 * renders through — image or video auto-detected from `props.src`'s extension, so adding a
 * new category never needs a new LayerType or a new component. `props.volume` defaults to 0:
 * uploaded b-roll/background/overlay clips never compete with the voiceover unless a layer
 * explicitly opts in (e.g. a music/SFX-adjacent use, which in practice goes through
 * `audio.sfxCues`/`musicFile` instead, never through a visual layer).
 */
const MediaLayer: React.FC<{ layer: Layer }> = ({ layer }) => {
  const src = String(layer.props.src ?? "");
  if (!src) return null;
  const ext = (src.split(".").pop() ?? "").toLowerCase();
  const isVideo = layer.props.mediaType === "video" || VIDEO_EXTENSIONS.has(ext);
  const style: React.CSSProperties = { width: "100%", height: "100%", objectFit: "cover" };

  if (isVideo) {
    // `OffthreadVideo` has no native `loop` prop — a looping overlay/particle video would need
    // Remotion's `<Loop>` wrapper (out of scope for this pass; checklist items are timed to
    // their own real durationSeconds, so most uploads don't need to loop).
    return (
      <OffthreadVideo
        src={staticFile(src)}
        style={style}
        volume={typeof layer.props.volume === "number" ? layer.props.volume : 0}
        muted={layer.props.volume === 0 || layer.props.volume === undefined}
      />
    );
  }
  return <Img src={staticFile(src)} style={style} />;
};

const ParticlesLayer: React.FC<{ layer: Layer }> = ({ layer }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { theme } = useSarionTheme();
  const type = (layer.props.particleType as ParticleType) ?? "digitalParticles";
  const seed = (layer.props.seed as number) ?? 0;
  const config = emitterPreset(type, seed, (layer.props.color as string) ?? theme.colors.accent);
  const particles = evaluateEmitter(config, frame, fps);
  return <ParticlesView particles={particles} color={config.color} />;
};

/**
 * Dispatches a Layer to its renderer purely by `layer.type` and wraps it in the
 * generic AnimationInterpreter. New layer types are added here once (a small,
 * bounded set of primitives) — scenes never define their own React components.
 */
export const LayerRenderer: React.FC<{ layer: Layer }> = ({ layer }) => {
  const { motionPack } = useSarionTheme();
  const enterPreset = layer.animation?.enter;
  const idlePreset = layer.animation?.idle ?? motionPack.defaults.cameraIdle;
  const exitPreset = layer.animation?.exit;

  let content: React.ReactNode;
  switch (layer.type) {
    case "text":
      content = <TextLayer layer={layer} />;
      break;
    case "logoBadge":
      content = <LogoBadgeLayer layer={layer} />;
      break;
    case "iconCascade":
      content = <IconCascadeLayer layer={layer} />;
      break;
    case "chart":
      content = (
        <GlassCard>
          <ChartLayer layer={layer} />
        </GlassCard>
      );
      break;
    case "shape":
      content = <ShapeLayer layer={layer} />;
      break;
    case "glassCard":
      content = <GlassCard>{String(layer.props.text ?? "")}</GlassCard>;
      break;
    case "media":
      content = <MediaLayer layer={layer} />;
      break;
    case "particles":
      content = <ParticlesLayer layer={layer} />;
      break;
    default:
      content = null;
  }

  // Exit fade-out: only meaningful when the layer has a bounded local duration (set by the
  // Composition Engine's TimelinePlanner) — reuses the enter preset's own data, played in
  // reverse, starting late enough that it finishes exactly at the layer's local duration end.
  const exitPresetData = getPreset(exitPreset);
  const exitDelay =
    exitPresetData && layer.durationFrames !== undefined ? Math.max(0, layer.durationFrames - exitPresetData.durationFrames) : undefined;

  const withExit =
    exitPreset && exitDelay !== undefined ? (
      <AnimationInterpreter presetId={exitPreset} delayFrames={exitDelay} reverse>
        {content}
      </AnimationInterpreter>
    ) : (
      content
    );

  return (
    <AnimationInterpreter presetId={idlePreset}>
      <AnimationInterpreter presetId={enterPreset} delayFrames={layer.delayFrames ?? 0}>
        {withExit}
      </AnimationInterpreter>
    </AnimationInterpreter>
  );
};
