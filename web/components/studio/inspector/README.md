# The Inspector

The right-side panel in `/studio/[id]` — 14 tabs, every control bound to a real field the
renderer (or an engine feeding it) actually consumes. No tab renders a "coming soon" state;
where an engine field exists but has no rendering consumer, the tab says so explicitly instead
of pretending (see "Honesty notes" below).

## Architecture

```
Tab component (web/components/studio/inspector/*.tsx)
  -> api.ts client function (web/lib/api.ts)
  -> PATCH /api/projects/[id]/scenes (action-discriminated route)
  -> engineBridge mutation function (web/lib/engineBridge/buildConfig.ts)
  -> writeProjectConfig() -> project.config.json on disk
  -> response config -> useEditorStore.applyConfig() -> React re-render
  -> CenterPreview's <PreviewPlayer> picks up the new config prop -> Remotion re-evaluates the frame
```

`useEditorStore` (Phase 1) already tracks undo/redo history on every `applyConfig` call, so every
Inspector edit gets Undo/Redo/History for free — no tab implements its own history.

## State flow per tab

| Tab | Scope | Real field(s) | Mutation |
|---|---|---|---|
| Properties | Scene | headline, subtitle, role, durationFrames, visible, locked, notes | `updateScene` |
| Motion | Layer | `animation.enter`, `animation.idle`, `delayFrames` | `updateLayer` |
| Camera | Scene | `motionDirective.camera.{type,speed}`, `pace` | `updateScene` |
| Typography | Project | `meta.captionStyleOverride` (font/weight/size/lineHeight/letterSpacing/align/gradient/stroke/shadow/autoWrap) | `updateCaptionStyleOverride` |
| Lighting | Scene | `motionDirective.lightingOverride` | `updateScene` |
| Effects | Scene | `scene.effects[]` | `updateScene` |
| Particles | Scene | `motionDirective.particleOverride` | `updateScene` |
| Physics | Scene | `motionDirective.physicsOverride` | `updateScene` |
| Depth | Scene | `motionDirective.depthOverride` | `updateScene` |
| Assets | Layer | `layer.props.assetRef` via real `AssetEngine.searchAssets` | `updateLayer` |
| Audio | Project | `audio.musicDucking`, `audio.sfxCues[].{volume,fadeInFrames,fadeOutFrames}` | `updateAudioSettings` |
| Director | Read/scene | `DirectionDocument.scores/critique/revisionHistory` | applies via `updateScene`/`updateCaptionStyleOverride` for camera/motionIntensity/typography actions |
| Animation | Layer | `animation.exit` + preset curve readout | `updateLayer` |
| Metadata | Read-only | scene id/role/frame range/VO range/layer count | none |

## Property binding & the Motion Engine wiring

Before this phase, `MotionEngine` (camera/lighting/effects/particles/physics/depth) was fully
implemented and tested but never called by `Scene.tsx` — only by tests and a standalone demo
composition. `Scene.tsx` now calls `planBeat`/`evaluateFrame` whenever `scene.motionDirective`
is present; scenes without one keep the exact legacy shake/breathe camera (backward compatible —
every project created before this phase renders identically). This is why Camera / Lighting /
Effects / Particles / Physics / Depth tabs show an "Enable Motion Engine for this scene" prompt
until a directive exists — before that point there's genuinely nothing for those controls to
drive.

`MotionDirective` gained four optional override fields (`particleOverride`, `lightingOverride`,
`physicsOverride`, `depthOverride`), merged inside `planBeat` over the engine's own computed
defaults. Undefined overrides are byte-identical to pre-Phase-3 behavior — proven by
`src/motion-engine/__tests__/MotionEngineOverrides.test.ts`.

## Honesty notes (documented, not hidden)

- **Camera**: Parallax/Perspective aren't separate inputs — they're `ParallaxEngine`/`DepthEngine`
  functions of the Depth value, so they live in the Depth tab's readout instead of being fake
  duplicate Camera controls.
- **Particles**: no `blendMode` or per-particle `lifetime` field exists in `ParticleEmitterConfig` —
  lifetime is a fixed property of each particle `type`'s internal profile (see `ParticleEngine.ts`).
- **Physics**: only affects keyframes using the `"physics"` easing curve (mass/drag/gravity map
  into that spring's mass/damping/stiffness). Velocity has no free-body simulation consumer in the
  renderer yet, so it's tracked but not independently rendered.
- **Typography**: "Responsive" and "Safe Area" aren't per-style toggles — responsive sizing is
  frame-size-derived layout, and safe area is `SafeAreaEngine`, applied per-Layer
  (`respectSafeArea`), not per caption style.
- **Director**: one-click Apply is wired for `camera`, `motionIntensity`, and `typography` revision
  actions (real mutations through the same engineBridge functions above). `asset`/`transition`
  actions are shown with a pointer to the Assets/Properties tab rather than faked, since no
  per-scene asset-swap-from-a-suggestion endpoint exists yet.

## Validation

- Scene duration and layer edits reuse `updateScene`'s existing `durationFrames >= 3` clamp.
- Camera/Effect/Particle/Light/Depth fields are rendered as `Select`s restricted to the real union
  types in `src/motion-engine/types.ts` — never free text, so an invalid enum value can't be typed.
- Layer transforms route through `SafeAreaEngine.clampToSafeArea` in `Scene.tsx` at render time
  (converting the Layer's center-anchored offset into `LayoutBox` space and back) unless a layer
  opts out via `respectSafeArea: false`.

## Performance

- Every tab commits a single-scene or single-layer patch (`updateScene`/`updateLayer`/
  `updateCaptionStyleOverride`/`updateAudioSettings`) — never a full-project rewrite from the UI
  side, even though the underlying file write rewrites the whole `project.config.json` (the same
  granularity Phase 1's timeline mutations already used).
- Sliders (`LabeledSlider`) and number/text inputs (`LabeledNumber`/`LabeledText`) hold changes in
  local/uncontrolled DOM state and only call the mutation on `onMouseUp`/`onBlur` — dragging a
  slider doesn't spam the API or trigger a config replace per pixel of movement.
- `useEditorStore.applyConfig` replaces the whole `config` object once per commit; React's
  reconciliation (plus each scene/layer component's stable `key`) limits the actual DOM/Remotion
  work to the parts of the tree whose props changed, not a full remount.

## Tests

- `src/motion-engine/__tests__/MotionEngineOverrides.test.ts` — proves the four override fields
  change `planBeat`/`evaluateFrame`'s output, and that omitting them is behavior-identical to
  before this phase.
- `web/lib/engineBridge/__tests__/inspectorMutations.test.ts` — the "Inspector → Engine → Preview
  → Render" proof: creates a throwaway fixture project, runs every new mutation function, confirms
  each patch lands in `project.config.json` on disk, and confirms `MotionEngine` produces a
  different `MotionFrame` after the mutation than before — plus a non-regression check that
  split/reorder/delete still relayout correctly alongside the new fields.
