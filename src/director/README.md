# AI Director

The brain of SARION Studio. The Story Engine decides WHAT the story is; the
Motion Engine knows HOW to animate; the **AI Director decides how the entire
video should be directed** — camera language, editing rhythm, brand
consistency, attention prediction, thumbnail strategy, audio direction — and
then **critiques its own plan and revises it** until the video clears a
quality bar, or explicitly reports why it can't. Backend only — no UI, no
editor, per this phase's scope. **Zero changes to the Rendering Engine, Asset
Engine, Story Engine, or Motion Engine's public APIs** — confirmed by
re-rendering the existing composition after this phase and getting the same
output.

## Verified end-to-end (not aspirational)

```
npm test                                              # 273 tests, all green (32 asset + 71 story + 92 motion + 78 director)
npm run direct projects/sarion-ai-comparison           # story.json -> direction.json
npm run render                                         # existing composition — confirmed unaffected
```

Real output from this repo's actual story:

```
AI Director: mode=sarion revisions=1 -> direction.json
  Scores: overall=99 hook=100 retention=99 visual=97 brand=100
  Quality gate: PASSED
  Critique findings: 1
    [low] overused_effect: Transition "flashWhite" is used on 5/6 beats (83%)
```

The one revision iteration is real, not simulated: iteration 1 relaxed the
typography word cap on 4 beats whose headlines genuinely needed more room
(`too_much_text`) and swapped beat-1's transition off the overused
`flashWhite` — both concrete `RevisionAction`s visible in
`direction.json.revisionHistory`.

## Pipeline

```
Story Engine's Beat[]  (unmodified, Phase 3)
        │  (matched by shape via DirectorBeatInput — no compile-time
        │   dependency on story-engine/types.ts, same decoupling
        │   pattern Motion Engine used for the Story Engine bridge)
        ▼
CreativeDirector.inferDirectorMode()      — picks the directorial voice (theme -> mode, or goal -> mode)
        │
        ├─ VisualDirector.directCamera() / directTypography()   — per beat, mode-biased, index-rotated
        ├─ RhythmDirector.computeRhythmCurve()                  — per-beat cut-rhythm multiplier (punchy vs breathing)
        ├─ EditingDirector.directEditing()                      — transition + cut duration + scene density
        ├─ PlatformDirector.applyPlatformConstraints()          — clamps all of the above to the target platform's ceilings
        ├─ AttentionDirector.computeAttentionCurve()             — per-second predicted viewer attention
        ├─ BrandDirector.checkBeatBrandCompliance() / checkVideoBrandCompliance()
        ├─ ThumbnailDirector.directThumbnail()                   — one concept, derived from the hook beat
        └─ AudioDirector.directAudio()                           — music energy curve, SFX, silence, beat drops
        │
        ▼
VideoCritic.critique()          — simulates the plan, finds concrete problems (10 categories)
VideoScorer.scoreVideo()        — 9 quality scores, every point traceable to a critique finding
QualityGate.evaluateQualityGate() — pass/fail against the mission's hard thresholds
        │
        ├─ if blocked: RevisionPlanner.planRevisions() -> RevisionPlanner.applyRevisions()
        │   (re-critique, re-score, re-gate — up to 3 iterations, stop early if a round doesn't improve overall)
        ▼
direction.json
        │
        ▼ (DirectorBridge.ts — the ONLY place direction.json touches anything downstream)
MotionEngine.planBeat() / evaluateFrame()   — REAL, UNMODIFIED Motion Engine API (Phase 4)
```

## "The renderer should remain unaware of the Director"

`DirectorBridge.toMotionDirective()` is the sole function that turns
direction.json back into a plain `MotionDirective` — the exact, unmodified
type `MotionEngine.planBeat()` already accepts (Phase 4). Nothing downstream
of the bridge can tell a Director ever ran. Proven in
`DirectorEngine.integration.test.ts`: real story.json → real `direct()` →
real `toMotionDirectives()` → real `planBeat()`/`evaluateFrame()`, no
throwing, no special-casing anywhere in the Motion Engine.

## Module reference

| File | Responsibility |
|---|---|
| `types.ts` | `direction.json` schema — `DirectorBeatInput` (the read-only bridge shape from Story Engine beats), `BeatDirection`, quality scores, critique, attention curve, thumbnail concept, audio direction |
| `presets/directorModes.json` | The 8 director voices from the mission (Apple/MrWhoseTheBoss/Futurepedia/AliAbdaal/Business/Minimal/Luxury/SARION), each with camera/typography/pacing/transition/audio defaults |
| `CreativeDirector.ts` | Picks the directorial voice — explicit id wins, else theme, else the video's stated goal |
| `VisualDirector.ts` | Per-beat camera language (mode-preferred moves, rotated by index so hooks/CTAs get the signature move but nothing else repeats) and typography language (mode baseline, tightened for short/fast beats) |
| `EditingDirector.ts` | Per-beat transition + cut duration + scene density, blending the mode's baseline with RhythmDirector's multiplier |
| `RhythmDirector.ts` | Computes a per-beat rhythm multiplier (punchy beats cut faster, explanatory beats breathe) and detects monotonous pacing |
| `AttentionDirector.ts` | Second-by-second predicted attention/retention curve (decay-and-recovery model) and per-beat drop prediction + interrupt suggestion |
| `BrandDirector.ts` | Theme-color, motion-language, and CTA-logo-usage checks against a `BrandProfile` — reads the SAME `themes.json`/`themeMotionProfiles.json` presets Phase 1/Phase 3 already use |
| `PlatformDirector.ts` | Clamps camera/typography/editing to the target platform's ceilings — reuses Story Engine's `platformProfiles.json` |
| `ThumbnailDirector.ts` | Thumbnail concept (composition/focal point/text/emotion/contrast/negative space/safe crop) derived from the hook beat, reusing Motion Engine's `SafeAreaEngine` for the crop math |
| `AudioDirector.ts` | Music energy curve, SFX placement, silence-before-impact moments, beat drops |
| `VideoCritic.ts` | Simulates the planned video, finds all 10 mission-specified problem categories, every finding carries a concrete recommendation |
| `VideoScorer.ts` | Converts critique findings + attention curve + brand violations into the 9 quality scores — rules-based and traceable, not a black box |
| `QualityGate.ts` | Pass/fail against the mission's hard thresholds (Hook<80, Retention<80, Brand<90, Visual<85, Overall<90 all block) |
| `RevisionPlanner.ts` | Turns findings into concrete `RevisionAction`s within the Director's actual authority (camera, motion intensity override, typography, transition, which suggested asset is primary) and applies them immutably |
| `DirectorBridge.ts` | The one-way translator from `direction.json` back into `MotionDirective` — the boundary that keeps the renderer/Motion Engine unaware of the Director |
| `DirectorEngine.ts` | The facade — `direct(input)` runs the whole pipeline including the ≤3-iteration revision loop |

## Quality scoring

9 dimensions (`hook`, `retention`, `visualQuality`, `motionQuality`,
`storyQuality`, `brandConsistency`, `thumbnailQuality`, `ctaStrength`, plus
`overall` as a weighted average). Every non-100 point is traceable: each
critique category maps to specific dimension(s)
(`VideoScorer.CATEGORY_DIMENSIONS`), and severity sets the deduction
(low=3, medium=7, high=15). `retention` additionally blends in the actual
predicted-attention-curve average, not just rule penalties — a video can have
zero critique findings and still score lower on retention if
`AttentionDirector` predicts real drops.

## Critique engine

`VideoCritic.critique()` checks all 10 categories from the mission: static
sections, weak hooks, repetitive motion, weak CTAs, overused effects, too
much text, weak pacing, asset repetition, scene imbalance, and camera
repetition. Every finding includes a `recommendation` — never just "this is
bad," always "do X."

## Revision engine — and its honest scope boundary

`RevisionPlanner` only proposes fixes within fields the Director actually
owns: camera language, a motion-intensity **override** (not the underlying
animation preset — that's Story Engine input), typography word caps,
transitions, and which suggested asset is primary. **`weak_pacing` and
`scene_imbalance` findings are deliberately NOT auto-revised** — fixing them
for real requires re-timing beats, which is Story Engine's job, and this
phase must not mutate that API. They still surface in `critique[]` so a
human (or a future phase) can act on them. `DirectorEngine.direct()` runs up
to 3 iterations, stopping early if a revision round produces zero actions or
doesn't improve the overall score.

## Attention prediction

`AttentionDirector.computeAttentionCurve()` is an explainable decay-and-
recovery model, not a trained classifier: attention decays every second at a
rate set by the beat's pace and emotional intensity, and gets a recovery
bump at every beat boundary (a cut is itself a pattern interrupt) plus
relief proportional to the beat's already-planned pattern-interrupt density
(from the Story Engine's `RetentionEngine`, Phase 3). `interruptSuggested`
fires only when a beat both predicts a drop AND has zero interrupts already
planned — the Director doesn't pile on top of retention work the Story
Engine already did.

## Director modes

All 8 modes from the mission — each genuinely changes camera moves,
typography weight/case/emphasis, cut rhythm, transitions, and audio energy.
Verified in `DirectorEngine.integration.test.ts`: switching `directorModeId`
between `apple` and `mrwhosetheboss` on the same real story produces
different cut durations, not just different labels.

## Tests

```
npm test
```

78 Director tests across 8 files (plus the 195 Asset/Story/Motion Engine
tests already in the repo — 273 total), including
`DirectorEngine.integration.test.ts`, which runs the real, unmodified Story
Engine's `story.json` through the full Director pipeline and bridges the
result into the real, unmodified Motion Engine — proving the WHAT → HOW-
DIRECTED → HOW-ANIMATED chain holds on production data end to end.
