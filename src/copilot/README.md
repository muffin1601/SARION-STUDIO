# AI Copilot — Gemini reasons, SARION executes

The Copilot lets you describe an edit in plain language ("make this scene more cinematic",
"use Apple style") instead of clicking through Inspector tabs. **Gemini's only job is
reasoning and planning.** It never touches a file, never edits JSON, never calls the
renderer — it returns a structured JSON plan, and SARION's existing Story/Motion/Asset/
Director/Rendering engines perform every actual edit, through the exact same functions the
human Inspector uses.

## Setup

1. Get a Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).
2. Create `web/.env.local` (untracked, never commit it):
   ```
   GEMINI_API_KEY=your-key-here
   ```
3. Restart `npm run dev` inside `web/` — Next.js loads `.env.local` automatically.
4. Open Settings in the app to confirm "GEMINI_API_KEY: configured" and adjust model/
   temperature/max tokens/streaming/system-prompt-override if you want (all optional; the
   key itself is never entered or stored there — see "Why the key isn't in Settings" below).

Why the key isn't in Settings: `studio-settings.json` is a plain file on disk that other
parts of the app read/write and that could end up in a screenshot, backup, or shared
project folder. An API key belongs in an untracked, process-local `.env.local` file only —
this is why the mission explicitly said "never hardcode keys" and "read from `.env`".

## Architecture

```
CopilotPanel.tsx (chat UI, in the Editor Shell's "AI Assistant" sidebar tab)
  │  user types: "make this scene more cinematic"
  ▼
POST /api/projects/[id]/copilot
  │  ContextBuilder.ts  — gathers REAL project/scene/story/motion/assets/director/theme state
  │  PromptBuilder.ts   — system prompt (with the action whitelist baked in) + user message
  │  GeminiClient.ts    — calls Gemini (via GeminiProvider.ts, the only file touching
  │                        @google/genai directly), classifies errors
  │  Streaming.ts        — splits streamed prose reasoning from the final ```json plan block
  │  ResponseValidator.ts— rejects malformed JSON / unknown action types / disallowed patch keys
  │  IntentParser.ts     — labels the validated intent for the panel's UI
  │  ActionPlanner.ts    — resolves "the selected scene" references, drops dangling ids,
  │                        orders deletes last
  ▼
CopilotPanel shows the plan: reasoning text + one checkbox card per proposed action
  │  user reviews, unchecks anything they don't want, clicks Apply
  ▼
POST /api/projects/[id]/copilot/apply
  │  copilotExecutor.ts (web/lib/engineBridge/) — re-validates, then calls the SAME
  │  engineBridge functions the Inspector calls: updateScene, updateLayer, reorderScenes,
  │  splitScene, deleteScene, updateCaptionStyleOverride, updateAudioSettings, duplicateScene
  ▼
Updated project.config.json -> useEditorStore.applyConfig() -> undo/redo already works,
Remotion preview updates instantly
```

`src/copilot/` has no `fs` or Next.js dependency (mirrors `src/motion-engine/`,
`src/director/` conventions) — `ContextBuilder` and `ConversationMemory` take real data as
plain function arguments rather than reading files themselves; the web route is the only
place that touches disk.

## The action whitelist (why Gemini can't bypass the architecture)

`actionRegistry.ts` is the single source of truth for exactly 8 action types Gemini may
propose — 1:1 with existing, already-tested `engineBridge` functions, using the identical
patch shapes already exposed to the human Inspector:

| Action | Calls | Patch keys allowed |
|---|---|---|
| `updateScene` | `updateScene()` | durationFrames, headline, subtitle, role, transitionInPresetId, motionDirective, effects, visible, locked, notes |
| `updateLayer` | `updateLayer()` | transform, animation, delayFrames, respectSafeArea, emphasis, props |
| `reorderScenes` | `reorderScenes()` | (orderedSceneIds array, no patch) |
| `splitScene` | `splitScene()` | (atFrame, no patch) |
| `deleteScene` | `deleteScene()` | (no patch) |
| `updateCaptionStyleOverride` | `updateCaptionStyleOverride()` | fontSize, fontWeight, fontFamily, normalColor, emphasisColor, emphasisAnimation, position, wordsPerLine, lineHeight, letterSpacing, align, gradient, strokeColor, strokeWidth, shadow, autoWrap |
| `updateAudioSettings` | `updateAudioSettings()` | musicDucking, sfxCuePatch |
| `duplicateScene` | `duplicateScene()` (new, minimal — clones a scene as a starting point for "generate new scene") | (no patch) |

`ResponseValidator.ts` rejects any action whose `type` or patch key falls outside this
table. There is no code path from a Gemini JSON response to anything else.

## Streaming

Gemini's JSON mode and live streamed prose don't mix well (partial JSON fragments aren't
readable mid-stream). So the streaming request asks Gemini to write plain-prose reasoning
first, then a fenced ` ```json ` block with the structured plan. `Streaming.ts` forwards
everything before the fence as live `reasoning` SSE events (shown character-by-character in
the panel) and parses/validates everything inside the fence once the stream ends, emitting
one final `plan` event. Non-streaming requests (`copilotStreaming: false` in Settings) skip
this split and use Gemini's native `responseMimeType: "application/json"` mode directly.

## Undo

Every accepted action goes through `useEditorStore.applyConfig()` — the exact mechanism
Phase 1's timeline and Phase 3's Inspector already use for undo/redo. No separate Copilot
undo stack exists or is needed.

## Validation / safety

- **Schema**: intent must be one of the 10 fixed values; every action must match the
  whitelist table above.
- **Existence**: `ActionPlanner` drops (with a warning shown as a suggestion) any action
  referencing a scene id that doesn't actually exist in the project — a scene could have
  been deleted between when Gemini saw the context and when the plan is applied.
- **Re-validation on apply**: `/copilot/apply` re-runs `ResponseValidator` — it never trusts
  that the client only ever sends back exactly what `/copilot` proposed.
- **Never silent**: a partially-failing plan (e.g. one action's target scene got deleted in
  the meantime) still applies every action that *did* succeed and reports which ones failed,
  rather than rolling back or silently dropping results.

## Error handling

`GeminiClient.ts` classifies failures into one of: `missing_key`, `rate_limit`, `quota`,
`network`, `timeout`, `invalid_response` — the panel shows the specific message, never a raw
stack trace.

| Symptom | Kind | Fix |
|---|---|---|
| "GEMINI_API_KEY is not set" | `missing_key` | Add it to `web/.env.local`, restart `next dev` |
| "429"/rate limit message | `rate_limit` | Wait and retry; consider lowering request frequency |
| "quota"/"RESOURCE_EXHAUSTED" | `quota` | Check your Google AI Studio quota/billing |
| Fetch/network failure | `network` | Check connectivity; Gemini API reachability |
| Request hangs / times out | `timeout` | Retry; consider a smaller `maxOutputTokens` |
| "Gemini did not return valid JSON" / no plan block found | `invalid_response` | Retry — this is the validator catching a malformed model response before it can touch anything |

## Tests

- `src/copilot/__tests__/ResponseValidator.test.ts` — accepts well-formed plans, rejects
  unknown intents/action types/patch keys, confirms sceneId can be omitted (resolved later)
  while layerId cannot.
- `src/copilot/__tests__/ActionPlanner.test.ts` — resolves an omitted sceneId to the current
  selection, drops actions referencing nonexistent scenes, orders deletes last.
- `web/lib/engineBridge/__tests__/copilotExecutor.test.ts` — the full requested proof: a
  fixture Gemini response (mocked — no real network call) is validated, planned, executed
  against a throwaway project, confirmed on disk, and confirmed to produce a different
  `MotionEngine` frame than before — "User Prompt → Gemini → Planner → Existing Engines →
  Preview → Render" as an automated data-flow test.

No test ever calls the real Gemini API — `GeminiProvider.ts` is the only file that would,
and it's never imported by a test, only by `GeminiClient.ts` at request time.
