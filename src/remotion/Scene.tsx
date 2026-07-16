import React, { useMemo } from "react";
import { AbsoluteFill, Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import type { Scene as SceneType } from "../types";
import { Background } from "./Background";
import { LayerRenderer } from "./LayerRenderer";
import { TransitionOverlay } from "./TransitionOverlay";
import { ParticlesView } from "./ParticlesView";
import { useSarionTheme } from "./ThemeContext";
import { planBeat, evaluateFrame, type MotionFrame } from "../motion-engine/MotionEngine";
import { seedFromId } from "../motion-engine/seed";
import { clampToSafeArea } from "../motion-engine/SafeAreaEngine";

const DEPTH_BLUR_PX: Record<"near" | "mid" | "far", number> = { near: 0, mid: 2, far: 6 };

const SceneCamera: React.FC<React.PropsWithChildren<{ shakeIntensity: number; breathingAmplitude: number }>> = ({
  children,
  shakeIntensity,
  breathingAmplitude,
}) => {
  const frame = useCurrentFrame();
  const breathe = 1 + breathingAmplitude * Math.sin(frame / 20);
  const shakeActive = frame < 6;
  const shakeX = shakeActive ? Math.sin(frame * 3) * 6 * shakeIntensity : 0;
  const shakeY = shakeActive ? Math.cos(frame * 2.5) * 6 * shakeIntensity : 0;

  return (
    <AbsoluteFill style={{ transform: `scale(${breathe}) translate(${shakeX}px, ${shakeY}px)` }}>
      {children}
    </AbsoluteFill>
  );
};

/** Converts a Layer's center-anchored `{x,y}` offset (percent, 0 = center) into SafeAreaEngine's
 * absolute-percent LayoutBox space, clamps it, and converts back — reusing the real safe-area
 * geometry rather than re-deriving margin math in the renderer. */
function clampLayerOffset(x: number, y: number): { x: number; y: number } {
  const box = clampToSafeArea({ id: "layer", xPercent: 50 + x, yPercent: 50 + y, widthPercent: 20, heightPercent: 20 });
  return { x: box.xPercent - 50, y: box.yPercent - 50 };
}

export const Scene: React.FC<{ scene: SceneType }> = ({ scene }) => {
  const { motionPack } = useSarionTheme();
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();

  // Only present on scenes the Inspector's Camera/Lighting/Effects/Particles/Physics/Depth
  // tabs have configured — absent scenes (every project created before this wiring existed)
  // fall through to the exact legacy SceneCamera path below, byte-for-byte unchanged.
  const plan = useMemo(
    () => (scene.motionDirective ? planBeat(scene.motionDirective, seedFromId(scene.id)) : null),
    [scene.id, scene.motionDirective]
  );
  const motionFrame: MotionFrame | null = plan ? evaluateFrame(plan, frame, fps, scene.effects ?? []) : null;

  if (scene.visible === false) return null;

  const content = (
    <>
      <Background />

      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", top: -250 }}>
        <LayerRenderer
          layer={{ id: "headline", type: "text", props: { text: scene.headline } }}
        />
      </AbsoluteFill>

      {scene.layers
        .filter((l) => l.id !== "headline")
        .map((layer) => {
          const rawX = layer.transform?.x ?? 0;
          const rawY = layer.transform?.y ?? 30; // default: lower-middle content zone
          const { x, y } = layer.respectSafeArea === false ? { x: rawX, y: rawY } : clampLayerOffset(rawX, rawY);
          const scale = layer.transform?.scale ?? 1;
          const rotate = layer.transform?.rotate ?? 0;
          const opacity = layer.transform?.opacity ?? 1;
          // A box's actual DOM size comes from width/height (percent of frame) — undefined
          // means "fill the frame", the exact bounds a plain AbsoluteFill already had before
          // this field existed. `scale` still zooms the box for animation (punch/pop), but no
          // longer stands in for real sizing — a `media` layer's `objectFit: cover` fills
          // WHATEVER box it's given, so a "card" needs a real smaller box, not a >1 scale on an
          // already-full-bleed one (verified live: that just makes it more full-screen).
          const width = layer.transform?.width ?? 100;
          const height = layer.transform?.height ?? 100;
          // `left`/`top` percentages are relative to the FRAME (the containing block) — unlike
          // `transform: translate()`, whose percentages are relative to the element's OWN size.
          // Positioning via left/top keeps `x`/`y`'s documented contract ("percent of frame")
          // true regardless of the box's width/height — verified live: using translate() here
          // made a small (16%-wide) box's offset ~6x smaller than intended once boxes stopped
          // always being full-frame.
          const layerEl = (
            <div
              style={{
                position: "absolute",
                left: `${50 + x - width / 2}%`,
                top: `${50 + y - height / 2}%`,
                width: `${width}%`,
                height: `${height}%`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transform: `scale(${scale}) rotate(${rotate}deg)`,
                opacity,
              }}
            >
              <LayerRenderer layer={layer} />
            </div>
          );
          // Layers with a bounded local window (e.g. an 8s b-roll clip inside a 12s scene) get
          // their own Sequence so they can appear mid-scene and leave before the scene ends —
          // every other layer (startFrame/durationFrames both undefined) keeps spanning the
          // whole scene exactly like before this field existed.
          if (layer.startFrame !== undefined && layer.durationFrames !== undefined) {
            return (
              <Sequence key={layer.id} from={layer.startFrame} durationInFrames={layer.durationFrames} layout="none">
                {layerEl}
              </Sequence>
            );
          }
          return <React.Fragment key={layer.id}>{layerEl}</React.Fragment>;
        })}

      <TransitionOverlay presetId={scene.transitionInPresetId} />
    </>
  );

  if (motionFrame && plan) {
    const depthBlur = DEPTH_BLUR_PX[plan.depthLayer];
    return (
      <AbsoluteFill style={{ transform: motionFrame.cameraTransform }}>
        <AbsoluteFill
          style={{
            filter: [motionFrame.layerFilter, depthBlur > 0 ? `blur(${depthBlur}px)` : ""].filter(Boolean).join(" "),
            opacity: motionFrame.layerOpacity,
          }}
        >
          {content}
        </AbsoluteFill>
        <ParticlesView particles={motionFrame.particles} />
        {motionFrame.lightingCss.background && (
          <AbsoluteFill style={{ background: motionFrame.lightingCss.background, mixBlendMode: "screen" }} />
        )}
      </AbsoluteFill>
    );
  }

  return (
    <SceneCamera
      shakeIntensity={motionPack.cameraShakeIntensity}
      breathingAmplitude={motionPack.breathingScaleAmplitude}
    >
      {content}
    </SceneCamera>
  );
};
