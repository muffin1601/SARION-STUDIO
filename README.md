# SARION Studio

A config-driven AI video generation engine — the founding layer of "Canva + CapCut
+ Remotion for YouTube automation." This package is **Phase 1**: the engine, with
no UI yet. It exists to prove the core architectural rule before any UI gets built
on top of it: **a video is 100% described by data (project config + presets);
no component in `src/remotion` ever branches on which video, brand, or scene it's
rendering.**

## What's real right now (verified, not aspirational)

Ran end-to-end in this repo:

```
npm install
npx tsx src/cli/build.ts projects/sarion-ai-comparison   # transcript -> scenes (engine)
npm run render                                            # scenes -> out/sarion-ai-comparison.mp4
```

Produced a real 25.92s MP4 from nothing but a voiceover file and a
`wizard-answers.json` (theme/motion-pack/caption-style choices). The engine:

- **Auto-classified 7 scenes** from the raw transcript with no manual scene
  authoring — `hook`, `demo`, `proof`, `comparison` (x2), `explanation`, `cta` —
  purely from keyword heuristics in `generateScenesFromTranscript.ts`.
- **Auto-detected mentioned brands** (ChatGPT, Claude, Gemini) per sentence and
  attached the right layer type automatically: a 3-way `iconCascade` when multiple
  brands are mentioned together, a single `logoBadge` when one is, a `chart` layer
  on comparison/proof beats.
- **Swapped the entire look with zero code changes**: re-ran the same transcript
  through `themeId: cyberpunk`, `motionPackId: fast-shorts`, `captionStyleId:
  mrbeast` and got a visually distinct render (verified via a rendered still frame,
  `out/preview-cyberpunk-frame100.png`) — different colors, different caption
  animation, different pacing, same engine code.

## Architecture

```
src/
  types/index.ts              — ProjectConfig, Scene, Layer, Theme, MotionPack,
                                 AnimationPreset, CaptionStyle. The data contract.
  presets/
    themes.json                — 6 style packs (SARION, Modern Tech, Apple,
                                  Cyberpunk, Minimal, Luxury)
    motionPacks.json            — 6 motion languages (Premium Motion, Fast Shorts,
                                  Cinematic, Startup, Minimal, Luxury)
    animationPresets.json       — 15 reusable animation shapes (fade, slide, pop,
                                  bounce, elastic, glitch-adjacent shake, flip,
                                  overshoot, particle burst, breathing idle,
                                  punch zoom, + 3 transition shapes)
    captionStyles.json          — 6 caption presets (Hormozi, MrBeast, Ali Abdaal,
                                  Futurepedia, Apple Minimal, SARION default)
    emphasisDictionary.json     — AI tools / companies / keywords / money & number
                                  regexes — the single source of truth for what
                                  counts as "important" in a script
  engine/
    emphasis.ts                 — classifies a word into money/number/ai_tool/
                                  company/keyword, or null
    generateScenesFromTranscript.ts
                                 — transcript words -> sentences -> role-classified
                                  Scene[] with auto-attached Layer[]
    buildProjectConfig.ts       — orchestrator: wizard answers + transcript ->
                                  full ProjectConfig (this is what a "Generate"
                                  button in a future UI would call)
  remotion/
    Root.tsx                    — registers one Composition per project folder
    GenericComposition.tsx      — the ONE composition for the whole studio;
                                  renders any ProjectConfig
    ThemeContext.tsx            — resolves theme/motionPack/captionStyle ids to
                                  their preset objects, provides via context
    Background.tsx              — theme.backgroundStyle-driven animated bg
                                  (mesh/grid/particles/solid)
    Scene.tsx                   — positions a scene's layers, applies camera
                                  (breathing scale + shake, from the motion pack),
                                  fires the transition overlay
    LayerRenderer.tsx            — dispatches Layer.type to one of a small fixed
                                  set of primitive renderers (text, logoBadge,
                                  iconCascade, chart, shape, glassCard)
    AnimationInterpreter.tsx     — turns an AnimationPreset (property/from/to list)
                                  into actual transform/opacity/filter CSS. The
                                  ONLY place preset data becomes pixels.
    TransitionOverlay.tsx        — same idea for scene-to-scene transitions
    Captions.tsx                 — karaoke captions driven entirely by the active
                                  CaptionStyle preset + the emphasis engine
    OptionalAudio.tsx            — HEAD-checks an asset before playing it, so
                                  missing music/SFX never breaks a render
  cli/
    transcribe.py                — Step 3: faster-whisper word-level transcription
    build.ts                     — Step 8 equivalent: wizard-answers.json +
                                  transcript.json -> project.config.json
projects/
  sarion-ai-comparison/
    wizard-answers.json          — what a Create Project + Steps 1-6 wizard would
                                  produce
    transcript.json              — Whisper output (real, not estimated)
    project.config.json          — engine output (generated, not hand-written —
                                  regenerate any time with build.ts)
    public/voiceover.mp3
```

### The rule this package enforces

If you ever find yourself wanting to add an `if (scene.id === 'hook')` or
`if (brand === 'chatgpt')` inside `src/remotion/*`, the fix is **not** to add the
branch — it's to add a new `Layer.type`, a new `AnimationPreset`, or a new entry
in `emphasisDictionary.json` / `BRAND_COLORS`. That keeps the renderer a pure
interpreter and every future video a config change, not a code change.

## Roadmap — the 20-step vision, phase by phase

| Step | Feature | Status |
|---|---|---|
| Create Project screen (name, short/long, aspect ratio, fps, resolution) | UI | **Not built** — but `ProjectMeta`/`frameSize()` in `types/index.ts` already model every field it would collect |
| 1. Upload/Paste/Generate script | UI + AI | Not built |
| 2. Upload voice / ElevenLabs generation | UI + API | Not built. `wizard-answers.json.voiceoverFile` is the slot it fills |
| 3. Generate transcript (Faster Whisper, word/sentence timestamps, scene suggestions, emphasis) | **Done** | `cli/transcribe.py` + `engine/generateScenesFromTranscript.ts` + `engine/emphasis.ts` |
| 4. Choose Style | **Done (data)**, UI not built | `presets/themes.json`, 6 packs ready; picking one is a UI dropdown away |
| 5. Choose Motion Pack | **Done (data)**, UI not built | `presets/motionPacks.json`, 6 packs ready |
| 6. Upload Assets (logos, screenshots, b-roll, music, fonts, watermark) | **Backend done (Phase 2)**, upload UI not built | `src/asset-engine/` — metadata schema, scanner, indexer, resolver, fallback chain, caching, search all real and tested (32 tests). "Upload" today = drop a folder + `metadata.json` into `/assets`, run `npm run assets`. See `src/asset-engine/README.md` |
| 7. Asset Library (folders, drag-drop) | **Backend done (Phase 2)**, drag-drop UI not built | folder taxonomy (`logos/3d/icons/backgrounds/glass/devices/charts/money/particles/lottie/videos/music/sfx/fonts/branding`) is real on disk; `AssetEngine.searchAssets()`/`getCategories()`/`getVariants()`/`getPreview()` are the exact APIs a drag-drop picker would call |
| 8. Scene Builder (auto scenes from transcript) | **Done, now story-driven (Phase 3)** | `generateScenesFromTranscript.ts` (Phase 1, still available) + `src/story-engine/` (Phase 3) — Acts/Beats/emotion/pacing/retention instead of flat scene splitting. See `src/story-engine/README.md` |
| 9. Motion Engine (scale/rotate/opacity/position/blur/glow/shadow/spring/shake/depth/parallax/physics) | **Partial** | scale/rotate/opacity/translate/blur/glow/spring/shake done in `AnimationInterpreter.tsx` + `Scene.tsx` camera; depth/parallax/physics not yet |
| 10. Camera System (pan/zoom/orbit/tracking/focus/DoF/shake) | **Partial** | breathing zoom + punch-zoom + shake done; pan/orbit/tracking/DoF not yet (would need a `Camera` layer type + 3D transform support) |
| 11. Animation Library (reusable presets) | **Done** | `presets/animationPresets.json`, 15 presets, trivially extensible |
| 12. Text Engine (gradient/glass/stroke/glow/animated fill/karaoke/per-word/per-letter/auto-resize) | **Partial** | glow + per-word done; gradient/glass-text/stroke/per-letter/**auto-resize not done** — confirmed gap (see cyberpunk-theme test above, headline clipped off-frame) |
| 13. Captions (Hormozi/Abdaal/MrBeast/Futurepedia/Apple/Minimal/Custom styles) | **Done** | `presets/captionStyles.json`, 6 styles, all driving the same `Captions.tsx` |
| 14. Automatic Emphasis (money/numbers/AI tools/companies) | **Done** | `engine/emphasis.ts` + `emphasisDictionary.json` |
| 15. Timeline (drag/resize/split/duplicate/mute/lock/layers/groups/nested comps) | Not built | needs a full editor UI; `Scene`/`Layer` arrays are already the right shape for a timeline to read/write |
| 16. Effects (lens flare/light rays/particles/glow/fire/smoke/bokeh/noise/chromatic aberration/motion blur/bloom) | **Partial** | glow + basic particle burst done; the rest not yet |
| 17. 3D (logos/cards/devices/text/charts/camera) | Not built | would need a WebGL layer type (`@remotion/three` or similar) |
| 18. Realtime Preview | **Done (Remotion Studio)** | `npm run studio` gives instant scrubbing today — a custom in-app preview pane is future work |
| 19. Export (1080/1440/4K, GIF, PNG frames, transparent, MOV/MP4/WebM) | **Partial** | 1080p/1440p/4K sizing modeled in `types.ts`; MP4 render verified; GIF/PNG-sequence/transparent/MOV/WebM not wired into the CLI yet (Remotion supports all of these natively — it's CLI flag plumbing, not new architecture) |
| 20. Architecture (config-driven, no hardcoded scenes) | **Done** | this whole package |

## Known gaps to fix next (in priority order)

1. **Text auto-resize/wrap** — long headlines can overflow the frame width at
   fixed font-size 88 (reproduced with the cyberpunk/fast-shorts/mrbeast preset
   combo above). Needs a measure-and-shrink pass in `TextLayer`.
2. **Real logo/screenshot art** — the seeded `/assets` library (Phase 2) has
   real metadata/variants/fallback logic but placeholder-quality generated SVG
   art, not licensed logo files or actual product screenshots. Swap the files,
   keep everything else.
3. **Timeline UI** (Step 15) — turns this from "generate once" into "generate,
   then nudge" without ever hand-editing `project.config.json`.
4. **Create Project + Wizard UI + Asset upload UI** (Steps 1-7 as actual
   screens) — wraps `buildProjectConfig()` and `AssetEngine` in a Next.js flow
   instead of hand-editing `wizard-answers.json` / dropping files in manually.
5. **NarrativeAnalyzer's keyword fallback** (Phase 3) — one real sentence in
   this repo's own transcript falls through to a generic `"why"` purpose and
   produces an extra act; documented in `src/story-engine/README.md`'s "Known
   heuristic limitations" — worth an embeddings/LLM upgrade later.

## Phase 2: Asset Engine

`src/asset-engine/` replaced all hardcoded brand→color/path mappings in
`LayerRenderer.tsx` with a real resolver: metadata-driven assets, fuzzy
search, theme-aware style/variant fallback (`3D → Glass → SVG → PNG →
placeholder`), LRU caching, auto-tagging, validation, and a transcript-driven
"AI resolver" (`resolveFromTranscript("ChatGPT costs $20")` → ChatGPT logo +
money assets). 32 automated tests, all passing. Full detail in
`src/asset-engine/README.md`.

## Phase 3: Story Engine

`src/story-engine/` upgrades scene generation from flat transcript-splitting
into story-aware planning: per-sentence hook/emotion/topic/information-density
analysis, beat detection (purpose + pause-aware grouping), a 3-act structure,
theme- and platform-aware camera/motion/typography planning, a retention
engine that plans pattern-interrupt cadence, and automatic CTA generation —
all written to `story.json`. It never touches `src/remotion/` — a new adapter
(`story-engine/adapters/storyToScenes.ts`) translates `story.json` into the
same `Scene[]`/`Layer[]` shape Phase 1 already produced, so the unmodified
renderer, `resolveSceneAssets.ts`, and Asset Engine all keep working as-is.
71 new automated tests (103 total across the repo), all passing, including a
full pipeline run against this repo's real transcript. Full detail in
`src/story-engine/README.md`.

## Phase 4: Motion Engine

`src/motion-engine/` upgrades animation from preset-based to a true cinematic
motion system: a 12-move virtual camera (push/pull/pan/tilt/truck/pedestal/
orbit/dolly/crane/tracking/focusPull/shake), closed-form physics (bounce,
gravity, drag, momentum-conserving collisions), 11 deterministic particle
types, 8 light types, real depth (perspective scale + automatic z-ordering +
depth-of-field), 9 collision-free composition layouts, and reusable
"animation graphs" composing scale+glow+blur+rotation+particles+lighting with
Disney-principle timing (anticipation/overshoot/ease). `CameraPlanner.ts` is
the literal Story-Engine-decides-WHAT / Motion-Engine-decides-HOW bridge —
proven against the real, unmodified Story Engine output in
`StoryEngineBridge.integration.test.ts`. Zero changes to the Rendering Engine,
Asset Engine, or Story Engine — confirmed by re-rendering the existing
composition and diffing the output. 92 new tests (195 total across the repo,
all passing), including two real bugs (a bad default focus distance and a
camera-blur function reading absolute position instead of frame-delta) caught
and fixed before being called done. Full detail in `src/motion-engine/README.md`.

## Phase 5: AI Director

`src/director/` sits above the Story Engine and Motion Engine as the
creative-director layer: 8 directorial voices (Apple/MrWhoseTheBoss/
Futurepedia/AliAbdaal/Business/Minimal/Luxury/SARION) each genuinely bias
camera language, typography, editing rhythm, transitions, and audio energy;
a `VideoCritic` simulates the planned video and finds 10 categories of
concrete problems (static sections, weak hooks, repetitive motion, weak
CTAs, overused effects, too much text, weak pacing, asset repetition, scene
imbalance, camera repetition); a `VideoScorer` turns those into 9 traceable
quality scores; a `QualityGate` blocks export below the mission's thresholds
(Hook<80, Retention<80, Brand<90, Visual<85, Overall<90); and a
`RevisionPlanner` automatically fixes what's within the Director's own
authority, up to 3 iterations. Output is `direction.json` — the renderer and
Motion Engine remain completely unaware a Director exists;
`DirectorBridge.ts` is the sole function that turns direction.json back into
a plain, unmodified `MotionDirective`. Verified against this repo's real
`story.json`: `npm run direct projects/sarion-ai-comparison` scores 99/100
overall after one real, logged revision (relaxed a typography cap on 4
beats, swapped an overused transition) and passes the quality gate. 78 new
tests (273 total across the repo, all passing). Full detail in
`src/director/README.md`.

## Local run requirements

- Node 18+, Python 3.10+ with `faster-whisper` installed (`pip install
  faster-whisper`) for transcription.
- Runs entirely locally — no cloud backend, per the local-desktop decision for
  this phase. FFmpeg/Whisper/Remotion render all execute on your machine.
