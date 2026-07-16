# Motion Engine

Upgrades SARION Studio from preset-based animation into a cinematic motion
system: a virtual camera, true depth, particles, lighting, physics, and
composable animation graphs. Backend/computation only — no UI, no timeline,
no editor panels, per this phase's scope. **Every existing system (Rendering
Engine, Asset Engine, Story Engine, Theme System, Motion Packs, Caption
Styles, CLI, Render Pipeline) is unmodified.** Verified by re-rendering
`sarion-ai-comparison` after this phase and confirming byte-identical output.

## Division of responsibility (the mission's core rule)

- **Story Engine decides WHAT** — a beat's `camera` type/speed, `motion`
  preset/intensity, and `pace` (already existed, unchanged, in
  `story-engine/types.ts`'s `Beat`).
- **Motion Engine decides HOW** — the actual camera keyframes, easing curves,
  particle positions, lighting values, depth-of-field blur (this package).
- **The renderer just renders** — reads the numbers Motion Engine computed
  and draws them, same as it always read numbers from `AnimationInterpreter`.

`CameraPlanner.ts` is the literal bridge: it takes a beat's `camera`/`motion`/
`pace` (via the small `MotionDirective` shape, matched structurally rather
than importing `story-engine/types.ts`, so this package has zero compile-time
dependency on the Story Engine's internals) and turns it into a concrete
`CameraMove` the `CameraRig` can execute.

## Verified end-to-end (not aspirational)

```
npm test                                            # 195 tests, all green (32 asset + 71 story + 92 motion)
npx remotion still src/index.ts motion-engine-demo out/demo.png --frame=90
npm run render                                      # existing composition — confirmed byte-for-byte unaffected
```

A standalone proof composition (`motion-engine-demo`, registered as one
additive line in `Root.tsx` — the existing `PROJECTS` loop that renders
`sarion-ai-comparison` is untouched) demonstrates a `push` camera move, a
`heroReveal` animation graph (anticipation → spring overshoot → settle), glow
particles, and depth-of-field, all driven by `MotionEngine.planBeat()` +
`MotionEngine.evaluateFrame()` — two function calls, no new React component
complexity in the existing renderer tree.

**Two real bugs this engine's own tests caught before calling it done:**
excessive default depth-of-field blur (the camera's default focus distance
didn't match the near depth plane, so foreground content rendered
unreadable-blurry) and camera-based motion blur reading the camera's
*absolute* position instead of its *frame-to-frame delta* (made a slow push
register as a violent blur). Both fixed at the source, both now covered by
regression tests (`CameraRig.test.ts`, `LightingEffectsBlur.test.ts`).

## Module reference

| File | Responsibility |
|---|---|
| `types.ts` | Vector3, Keyframe/Easing, CameraState/Move, PhysicsBody, ParticleEmitterConfig, LightSource, EffectConfig, LayoutBox, and the `MotionDirective` bridge shape |
| `KeyframeEngine.ts` | Evaluates keyframe tracks for any property (position/scale/rotation/opacity/blur/glow/shadow/brightness/contrast/hue/perspective/z/anchor) with linear/ease/bezier/spring/elastic/physics easing |
| `PhysicsEngine.ts` | Closed-form (not iterative) physics: drag-decayed velocity, gravity position integral, multi-bounce height with energy loss, overshoot curve, momentum-conserving collision resolution |
| `CameraRig.ts` | One pure function per named camera move: push/pull/pan/tilt/truck/pedestal/orbit/dolly/crane/tracking/focusPull/shake/static |
| `CameraPlanner.ts` | The Story-Engine-to-Motion-Engine bridge — turns a beat's narrative camera intent into a concrete `CameraMove` |
| `CameraEngine.ts` | Drives `CameraRig` across a beat's duration; layers a secondary shake onto high-intensity moves (Disney "secondary motion"); exports the CSS `transform` string |
| `DepthEngine.ts` | Near/mid/far → z; perspective-correct scale; automatic z-index ordering; atmospheric haze blur |
| `ParallaxEngine.ts` | Independent per-depth movement in response to camera translation — nearer layers shift more |
| `FocusEngine.ts` | Depth-of-field blur/sharpness from a layer's distance to the camera's current focus plane |
| `ParticleEngine.ts` | Deterministic (seeded, not `Math.random`) emitters for all 11 particle types: dust/smoke/fire/spark/glow/confetti/coins/dollarBills/stars/digitalParticles/lightRays |
| `LightingEngine.ts` | CSS-ready output for ambient/spot/directional/rim/glow/bloom/gradient/animated-highlight lights |
| `MotionBlurEngine.ts` | Velocity-based, camera-based, and object-based blur, combined sub-additively |
| `EffectsEngine.ts` | Lens flare, chromatic aberration, bloom, noise, film grain, vignette, light leak, glitch, glass refraction, shadow — deterministic flicker via the same seeded hash as particles |
| `SafeAreaEngine.ts` | Clamps/rescales any box into frame-safe margins; resolves overlaps between multiple boxes |
| `CompositionEngine.ts` | 9 reusable cinematic layouts (hero/comparison/splitScreen/top5/timeline/dashboard/pricing/statistics/tutorial), always collision-resolved |
| `AnimationComposer.ts` | Composes keyframe track + particles + lights into a named, reusable "animation graph"; ships 3 starter graphs (heroReveal/dataPointPop/cinematicPush) with Disney-principle timing baked in |
| `MotionEngine.ts` | The facade — `planBeat()` once per beat, `evaluateFrame()` every frame, returns everything a renderer needs in one object |

## Camera

12 named moves in `CameraRig.ts`, each a pure function of `(progress 0-1,
intensity 0-1)`. `CameraEngine.evaluateCamera()` drives progress from
`frame / move.durationFrames`, applies an ease-out curve, and — for moves
above 0.75 intensity that aren't already a shake — layers a subtle secondary
shake on top (handheld cameras are never perfectly clinical; this is what
makes a "bold" push read as premium rather than robotic). Depth-of-field
defaults to the near plane (z=120) so foreground subjects are in focus unless
a `focusPull`/`focus` move explicitly racks it.

## Particles

Every particle type shares one deterministic emitter
(`ParticleEngine.evaluateEmitter`) parameterized by a physical profile
(speed multiplier, gravity, drag, life, size range) — fire rises and
flickers fast, smoke drifts and expands slowly, coins/dollarBills fall under
real gravity via `PhysicsEngine.positionAtTime`, stars barely move. Each
particle's launch angle/speed/size/phase comes from a seeded hash of
`(emitter seed, particle index)`, never `Math.random()` — required because
Remotion can render frames out of order and must get the same pixels every
time for the same frame number.

## Lighting & depth

`DepthEngine` assigns near/mid/far a z-depth; `perspectiveScale()` makes
nearer content render bigger, `zIndexForDepth()` makes it automatically
composite on top — no manual layer ordering needed. `FocusEngine` computes
blur from a layer's distance to the camera's current focus plane (real
depth-of-field, not a flat background blur). `LightingEngine` covers all 8
light types from the mission (ambient/spot/directional/rim/glow/bloom/
gradient/animated highlight), each returning composable CSS fragments.

## Physics & Disney principles

`PhysicsEngine` functions are **closed-form**, not iterative simulation
loops — every function takes an elapsed time `t` and returns the exact state
at that instant. This matters because Remotion may render frame 400 before
frame 50; a step-by-step simulation would need to replay history, a
closed-form function doesn't. `bounceHeight()` gives multi-bounce decay with
real energy loss (`elasticity²` per bounce); `overshootCurve()` and the
`AnimationComposer`'s `heroRevealGraph` bake in anticipation (a small
pre-scale dip before the pop), overshoot (spring past 1.0), and ease-out
settle — the Disney principles the mission asked for, expressed as data
(keyframes), not hand-tuned per-scene code.

## Safe area & composition

`SafeAreaEngine.clampToSafeArea()` rescales-then-repositions any box that
would clip outside a 6%/22% (top/bottom, wider bottom margin for the caption
band)/6%/6% safe margin. `resolveCollisions()` guarantees no two boxes in a
layout overlap — it alternates nudging up/down with growing displacement from
each box's original position (a naive "always nudge down" strategy can get
stuck oscillating against the bottom margin without ever separating two
same-position boxes; this repo's own test caught that and it's now fixed and
regression-tested). `CompositionEngine.buildLayout()` wraps 9 named templates
around this — every template's output is guaranteed safe-area-clean and
overlap-free.

## Performance

- Every function in this package is O(1) or O(particle count) per frame —
  no whole-timeline precomputation, no unbounded loops (`PhysicsEngine`'s
  bounce walk and `SafeAreaEngine`'s collision resolver both cap their
  iteration count).
- Nothing allocates more than its own frame's output — `ParticleEngine`
  computes one frame's particle positions, not a particle history buffer.
- 4K rendering support is inherited "for free": every value here is computed
  in percent/px space relative to the frame, not baked to a specific
  resolution, so `frameSize()` (Phase 1, unchanged) scaling to 4K doesn't
  require any change in this package.
- Expensive-looking effects (glass refraction, chromatic aberration) are
  cheap in practice — single CSS `filter` string concatenation, no canvas
  work, no WebGL, so 30fps Remotion Studio preview stays responsive.

## Tests

```
npm test
```

92 Motion Engine tests across 15 files (plus the 71 Story Engine + 32 Asset
Engine tests already in the repo — 195 total), including
`StoryEngineBridge.integration.test.ts`, which runs the **real, unmodified**
Story Engine against this repo's real transcript and feeds every real beat's
camera/motion/pace into `MotionEngine.planBeat()`/`evaluateFrame()` — proving
the WHAT/HOW contract holds on production data, not just synthetic fixtures.
