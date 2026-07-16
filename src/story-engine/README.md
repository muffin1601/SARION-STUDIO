# Story Engine

Upgrades scene generation from "split the transcript into chunks" to "think
like a professional YouTube editor": story, emotion, purpose, pacing, and
retention, output as `story.json`. Backend architecture only — no UI, per this
phase's scope. Doesn't replace, modify, or import from `src/remotion/`; the
existing renderer, Asset Engine, and Phase-1 `generateScenesFromTranscript`
pipeline are all untouched.

## Verified end-to-end (not aspirational)

```
npm run story projects/sarion-ai-comparison        # transcript -> story.json
npm run build:fromStory projects/sarion-ai-comparison  # story.json -> project.config.json
npm run render                                      # -> out/sarion-ai-comparison.mp4
npm test                                             # 103 tests, all green (32 asset-engine + 71 story-engine)
```

Real output from this repo's transcript (`projects/sarion-ai-comparison/transcript.json`):

```
Story Engine: 4 acts, 6 beats -> story.json
  Acts:  setup -> confrontation -> setup -> resolution
  Beats: hook(fast) -> demo(medium) -> proof(fast) -> comparison(fast) -> why(fast) -> cta(medium)
  Pattern interrupts planned: 6
  Scene template: explainer
```

`npm run render` produces a real 6.2MB MP4 from the story-driven config,
through the completely unmodified Phase-1/Phase-2 rendering pipeline.

## Why story.json doesn't require touching the renderer

`src/types/index.ts` (Scene/Layer) already had everything the Story Engine
needs to express itself: `Scene.transitionInPresetId` is just a string id
into `presets/animationPresets.json`, and `Layer.animation.enter` accepts any
preset id too. So instead of teaching the renderer a new document format,
`story-engine/adapters/storyToScenes.ts` translates a `StoryDocument` into
plain `Scene[]`/`Layer[]` objects the existing `GenericComposition` already
knows how to draw — chosen transition ids, chosen animation preset ids,
resolved via the same unmodified `engine/resolveSceneAssets.ts` Phase-2 uses.
This is a one-way, additive bridge: `src/remotion/*.tsx` has zero new imports
and zero new branches.

```
transcript.json ─▶ StoryEngine.buildStory() ─▶ story.json
                                                    │
                                     adapters/storyToScenes.ts (NEW, additive)
                                                    │
                                                    ▼
                                         Scene[] / Layer[]   (unchanged shape)
                                                    │
                                engine/resolveSceneAssets.ts   (UNCHANGED)
                                                    │
                                                    ▼
                                        project.config.json
                                                    │
                                  src/remotion/GenericComposition.tsx  (UNCHANGED)
```

Two CLI paths now exist side by side:
- `cli/build.ts` — Phase 1's original transcript-driven path (still works,
  still the default in `npm run build:project`).
- `cli/story.ts` + `cli/buildFromStory.ts` — the new story-driven path. Both
  write the same `project.config.json` shape; the renderer can't tell them
  apart.

## Pipeline

```
transcriptWords (Whisper)
        │
  groupIntoSentences()          — REUSED from engine/generateScenesFromTranscript.ts, not duplicated
        │
        ▼
per-sentence analysis:
  HookDetector.detectHook()          — question / bold claim / statistic / warning /
                                        contrarian / mistake / secret / top list / comparison
  EmotionAnalyzer.analyzeEmotion()   — 9-emotion lexicon scoring, dominant + intensity
  TopicAnalyzer.extractTopics()      — reuses engine/emphasis.ts (money/number/ai_tool/company/keyword)
  InformationDensity.score...()      — 0-1 density from word count, numbers, clauses, topics
  NarrativeAnalyzer.classify...()    — HOOK/PROBLEM/WHY/PROOF/DEMO/COMPARISON/RESULT/CTA
        │
        ▼
BeatDetector.detectBeats()      — merges same-purpose sentences into beats;
                                   splits on purpose change OR a >0.6s pause
        │
        ▼
CTAPlanner.ensureCTA()          — guarantees the story ends on a CTA beat
        │
        ▼
ScenePlanner.planScene()  (per beat) — theme-aware + platform-aware:
  PacingEngine.classifyPace()        — fast/medium/slow from density + emotion
  camera plan                        — push/pull/orbit/pan/tracking/zoom/shake/focus,
                                        biased by presets/themeMotionProfiles.json
  motion plan                        — animation preset id + intensity, capped by the
                                        theme's intensityCap (Apple never goes "bold")
  typography plan                    — font scale / caption density / emphasis boost
  VisualSuggestionEngine.suggest...() — asks the Phase-2 Asset Engine what should be on screen
  RetentionEngine.planPatternInterrupts() — never leaves a long stretch static
  TransitionPlanner.planTransition() — picks the boundary-in transition from the
                                        emotional swing + pace of the beat
        │
        ▼
StoryPlanner.groupIntoActs()    — setup / confrontation / resolution (3-act structure)
StoryPlanner.pickSceneTemplate() — labels the closest-matching reusable template (informational only)
        │
        ▼
story.json
```

## story.json shape

```jsonc
{
  "meta": { "platform": "shorts", "themeId": "sarion", "motionPackId": "premium-motion",
            "sceneTemplateId": "explainer", "totalDurationSeconds": 25.87, "generatedAt": "..." },
  "sentences": [ /* SentenceAnalysis[] — hook/emotions/topics/informationDensity/narrativePurpose per sentence */ ],
  "acts": [ { "id": "act-1", "name": "setup", "beatIds": ["beat-1", "beat-2"], "start": 0, "end": 7.36 }, ... ],
  "beats": [
    {
      "id": "beat-1", "purpose": "hook", "start": 0, "end": 2.46,
      "dominantEmotion": "fear", "intensity": 0.8, "pace": "fast",
      "hook": { "type": "statistic", "confidence": 0.7 },
      "headline": "YOU'RE PROBABLY WASTING $20 EVERY MONTH",
      "suggestedAssets": [ { "assetType": "money", "assetName": "Dollar Bill", "role": "primary" }, ... ],
      "camera": { "type": "push", "speed": "fast" },
      "motion": { "animationPresetId": "bounce", "intensity": "standard" },
      "typography": { "fontSizeScale": 1.1, "density": "dense", "emphasisBoost": true },
      "transitionInPresetId": "flashWhite",
      "patternInterrupts": [ { "atSecond": 2.0, "type": "zoom", "reason": "..." } ]
    }
  ]
}
```

## Module reference

| File | Responsibility |
|---|---|
| `types.ts` | The `story.json` schema (types only) |
| `HookDetector.ts` | Regex/keyword rules (`lexicons/hookPatterns.json`) → hook archetype + confidence |
| `EmotionAnalyzer.ts` | 9-emotion lexicon scoring (`lexicons/emotionLexicon.json`) → dominant emotion + intensity |
| `TopicAnalyzer.ts` | Entity/topic extraction — thin wrapper over the existing `engine/emphasis.ts`, not a second dictionary |
| `InformationDensity.ts` | 0-1 density score from word count, numeric density, clause breaks, topic count |
| `NarrativeAnalyzer.ts` | Per-sentence purpose classification: hook/problem/why/proof/demo/comparison/result/cta |
| `BeatDetector.ts` | Groups sentences into beats on purpose change or a >0.6s pause |
| `CTAPlanner.ts` | Classifies explicit CTA types (subscribe/comment/like/visit/download/newsletter/book demo); guarantees a closing CTA beat |
| `PacingEngine.ts` | fast/medium/slow classification + concrete multipliers; platform profiles (shorts/tiktok/instagram/long) |
| `RetentionEngine.ts` | Plans pattern-interrupt timestamps so no stretch ever runs static too long |
| `VisualSuggestionEngine.ts` | Thin Node-side wrapper over `AssetEngine.resolveFromTranscript()` — no new resolution logic |
| `TransitionPlanner.ts` | Picks which existing transition preset (flashWhite/swipeLeft/maskReveal) fits a beat's emotional swing + pace |
| `ScenePlanner.ts` | Enriches a raw beat into the full plan: camera, motion (theme-capped), typography, assets, interrupts, transition |
| `StoryPlanner.ts` | Groups beats into 3 acts; picks the closest matching reusable scene template |
| `StoryEngine.ts` | Facade — the one function (`buildStory`) everything else should call |
| `adapters/storyToScenes.ts` | The one-way bridge into the existing renderer's `Scene[]`/`Layer[]` shape |

## Retention strategy

`RetentionEngine.planPatternInterrupts()` reads the platform's interrupt
cadence window (e.g. shorts: every 2-3.5s) and the beat's pace (fast beats get
the tighter end of the window) to decide whether/where interrupts are needed
within a beat's duration. A beat shorter than the cadence window gets zero —
its own entrance (scene transition + layer animation) already counts as one
pattern interrupt, so nothing is double-counted. If the beat's sentences
contain a numeric topic (a statistic, a price), interrupts prefer the
`statistic` type over the generic rotation
(camera/zoom/asset_swap/motion_change/typography_change/particle_burst/
visual_comparison/counter_animation).

## Theme-aware motion

`presets/themeMotionProfiles.json` maps a theme id to a `motionFeel` (minimal/
tech/glow/slow), a camera-type bias list, and an `intensityCap`.
`ScenePlanner.planScene()` never lets a beat's motion intensity exceed the
theme's cap — an "excitement" beat under the `apple` theme still renders
`subtle`, the same beat under `cyberpunk` can go `bold`. Any theme id not in
the table falls back to a sensible `default` profile rather than crashing —
covers themes named in the mission (Futurepedia → fast-feeling `tech`,
Business → `default`) without requiring changes to Phase 1's `themes.json`.

## Platform-aware pacing

`presets/platformProfiles.json` — `shorts`/`tiktok`/`instagram` all bias
toward short max scene length, dense captions, and tight interrupt cadence;
`long` relaxes all three. `PacingEngine.getPlatformProfile()` is the single
lookup point; unknown platforms fall back to `shorts` rather than throwing.

## Scene templates

`presets/sceneTemplates.json` — 15 reusable purpose-sequence templates (Hook,
Problem, Demo, Comparison, Timeline, Workflow, Statistics, News, Tutorial,
Top 5, Before/After, Pricing, Review, Explainer, CTA).
`StoryPlanner.pickSceneTemplate()` scores every template by overlap with the
beats' actual detected purpose sequence and picks the closest match — this is
informational (`story.meta.sceneTemplateId`) only; it labels what shape the
story turned out to have, it never overrides what NarrativeAnalyzer/
BeatDetector actually found in the content.

## Known heuristic limitations (honest, not hidden)

- **Keyword-based, not a trained model.** `NarrativeAnalyzer`/`EmotionAnalyzer`/
  `HookDetector` are regex/lexicon rules, matching the rest of this codebase's
  approach (`engine/emphasis.ts`). On the real transcript this repo ships,
  one sentence with no matching keyword rule ("So before paying for another
  AI subscription, make sure you're choosing the right one.") falls back to
  the generic `"why"` purpose and produces a second `setup` act late in the
  video (`setup -> confrontation -> setup -> resolution` instead of a clean
  three-act shape). Real, reproducible, and worth upgrading to embeddings or
  an LLM call later — the `classifyNarrativePurpose`/`autoTag`-style function
  signatures are written so that swap doesn't change any caller.
- **`ScenePlanner`'s camera/typography plans are informational** unless a
  future renderer change chooses to consume `Beat.camera`/`Beat.typography`
  directly — today only `Beat.motion.animationPresetId` and
  `Beat.transitionInPresetId` actually reach pixels, via the adapter, because
  those are the two fields the existing `Layer`/`Scene` types already had a
  slot for.

## Tests

```
npm test
```

71 Story Engine tests across 12 files, plus the 32 pre-existing Asset Engine
tests (103 total): unit tests per analyzer/planner, plus
`StoryEngine.integration.test.ts` which runs the full pipeline against the
**real** transcript shipped in `projects/sarion-ai-comparison/`, including a
check that every adapted layer type is one the unmodified `LayerRenderer`
actually knows how to render.
