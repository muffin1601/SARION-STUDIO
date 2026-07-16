# Asset Engine

The heart of SARION Studio's "no manual coding" promise: the renderer never
hardcodes a file path or a brand→color map. It asks this engine a semantic
question — `{ type: "logo", name: "ChatGPT", theme: "glass" }` — and gets back
the best available asset, with a graceful placeholder if nothing matches.
Backend architecture only — no UI, no React, per this phase's scope.

## Verified end-to-end (not aspirational)

```
npm run assets      # scan /assets, rebuild asset-index.json, sync public/assets, print report
npm test             # 32 tests, all green
```

Real output from this repo's seeded library (9 assets across 6 categories):

```
Total assets:        9
Categories: branding 1, charts 1, icons 1, logos 3, money 2, particles 1
Scan issues: 0    Validation errors: 0    Duplicate ids: 0
Thumbnails generated: 9/9
Synced to public/:   29 files -> public/assets
```

And the spec's own worked example, as an actual passing test
(`AssetEngine.integration.test.ts`):

```ts
engine.resolveFromTranscript("ChatGPT costs $20")
// -> [ChatGPT logo, Dollar Bill, Price Card]
```

## Why the renderer never touches `fs`

Remotion components render inside a headless-Chrome **browser** bundle — there
is no Node `fs`/`path` available there. So "the renderer asks the Asset
Engine" happens in two stages, not one call inside a React component:

1. **Node-side, at config-build time** (`engine/resolveSceneAssets.ts`, called
   from `cli/build.ts`): for every `logoBadge`/`iconCascade`/`chart` layer,
   calls `AssetEngine.resolveAsset({ type, name, theme })` and writes the
   result onto `layer.props.assetRef` / `assetRefs` as a plain
   `{ publicPath, colors, matchedBy }` object.
2. **Browser-side** (`remotion/LayerRenderer.tsx`): reads `assetRef.publicPath`
   and hands it straight to Remotion's `<Img src={staticFile(...)} />`. It
   never imports `AssetEngine`, never branches on a brand name, and its only
   fallback is a generic color swatch when `matchedBy === "placeholder"`.

This preserves the "renderer never knows file paths" rule while respecting
the real constraint that the actual lookup has to happen in Node.

## Folder structure

```
assets/
  logos/<id>/metadata.json + variant files      (ChatGPT, Claude, Gemini, ...)
  branding/<id>/...                              (SARION brand mark)
  money/<id>/...                                 (Dollar Bill, Price Card)
  icons/<id>/...
  particles/<id>/...
  charts/<id>/...
  3d/  backgrounds/  glass/  devices/  lottie/  videos/  music/  sfx/  fonts/
                                                  (folders exist, ready for assets)
public/assets/        <- mirror of /assets, written by `npm run assets`; this is
                          what Remotion's staticFile() actually serves at render time
public/previews/       <- auto-generated thumbnails (npm run assets), OUTSIDE /assets
                          so the scanner never mistakes a preview cache for an asset
asset-index.json       <- generated, not hand-written; the on-disk cache of AssetDatabase
```

Each asset is `assets/<category>/<id>/metadata.json` + one file per variant.
There is no manual indexing step — `npm run assets` (or
`AssetEngine.reindex()`) walks the tree and regenerates everything.

## Metadata schema (`AssetMetadata.ts`)

```jsonc
{
  "id": "chatgpt",              // stable slug, unique within its category
  "name": "ChatGPT",
  "category": "logos",
  "tags": ["ai", "openai", "chatbot"],
  "keywords": ["chat gpt", "gpt", "openai chat"],
  "colors": ["#10A37F"],         // used for placeholder-fallback tinting
  "themes": ["glass", "dark", "light", "sarion", "apple", "cyberpunk"],
  "author": "SARION Studio",
  "license": "internal",
  "priority": 10,                // higher wins when multiple assets match a search
  "quality": "premium",
  "variants": [
    { "style": "flat",  "format": "svg", "file": "flat.svg" },
    { "style": "glass", "format": "svg", "file": "glass.svg", "transparent": true },
    { "style": "dark",  "format": "svg", "file": "dark.svg" },
    { "style": "light", "format": "svg", "file": "light.svg" }
  ]
}
```

If `tags`/`keywords` are omitted, `AssetIndexer.autoTag()` derives them from
the id/name/category (heuristic today — see "AI auto-tagging" below).

## Adding an asset

1. `mkdir assets/<category>/<your-id>`
2. Add `metadata.json` (see schema above) + your variant files.
3. Run `npm run assets` — it scans, validates, auto-tags anything you left
   blank, generates preview thumbnails, and syncs into `public/assets`.
4. Any layer that requests `{ type, name: "Your Asset Name" }` will find it —
   no code change anywhere else in the studio.

## Core modules

| File | Responsibility |
|---|---|
| `AssetMetadata.ts` | The `metadata.json` schema (types only) |
| `AssetScanner.ts` | Walks `/assets`, returns raw records + issues. Never throws — a broken folder becomes an issue |
| `AssetIndexer.ts` | Validates (missing variant files, no variants, no colors/themes), detects duplicate ids, auto-tags, builds `asset-index.json` |
| `AssetDatabase.ts` | Lazy in-memory view over the index — loads once, never re-scans disk unless `.rebuild()` is called |
| `AssetCache.ts` | Generic LRU cache (used by `AssetLoader` for resolved paths + read file contents) |
| `AssetVariants.ts` | Picks the best variant for a style/format query, with the fallback chain: `3D → Glass → flat/SVG → PNG → (placeholder)` |
| `AssetLoader.ts` | Resolves a variant to an absolute + public path, lazily reads bytes only when asked, caches both |
| `AssetSearch.ts` | Fuzzy search (substring + Levenshtein) across name/id/tags/keywords/category, weighted + priority-boosted |
| `AssetResolver.ts` | `resolveAsset(query)` — the single question layers ask: exact id → fuzzy search → variant fallback → placeholder. Never throws |
| `AssetThumbnails.ts` | Generates preview/transparent-preview/dark-preview per asset; direct-copy for svg/png/webp, labeled placeholder for 3d/lottie/video/audio (no image-processing dependency required) |
| `AssetEngine.ts` | Public facade — the only module anything outside this folder should import |

## Public API (`AssetEngine`)

```ts
const engine = createDefaultAssetEngine(studioRoot);
engine.reindex();                                   // rescan + rewrite asset-index.json

engine.resolveAsset({ type: "logo", name: "ChatGPT", theme: "sarion" });
engine.searchAssets("money", { category: "money", limit: 5 });
engine.getCategories();                              // ["logos", "money", ...]
engine.getVariants("logos", "chatgpt");               // ["flat", "glass", "dark", "light"]
engine.getPreview("logos", "chatgpt");
engine.getAllAssets();

engine.resolveFromTranscript("ChatGPT costs $20");    // -> ChatGPT logo, Dollar Bill, Price Card
```

## Theme support

The same asset ships multiple visual variants (`flat`, `glass`, `dark`,
`light`, `neon`, ...). `AssetResolver` maps a `Theme.id` (from
`src/presets/themes.json`) to a preferred style via `THEME_STYLE_PREFERENCE`
in `AssetResolver.ts` — e.g. `cyberpunk` prefers `neon`, `apple` prefers
`light`/`minimal`. An explicit `query.style` always wins over the theme
default.

## Variant & fallback resolution

`AssetVariants.pickBestVariant()`:
1. Exact `style` + `format` match.
2. Exact `style` match, best format by quality rank (`3d > lottie > video >
   svg > webp > png > audio/font`).
3. Walk the style fallback chain: `3d → glass → flat → light → dark → white →
   black → neon → minimal`.
4. Anything the asset has at all.
5. `undefined` only if the asset has zero variants — `AssetResolver` turns
   that (and a missing-on-disk file) into the placeholder, never a crash.

## Caching

- `AssetDatabase` loads `asset-index.json` once per process (lazy — first
  access, not import time) and never re-scans disk unless `.rebuild()` is
  called explicitly.
- `AssetLoader` uses two `AssetCache` (LRU, capped) instances: resolved paths
  (500 entries) and read file bytes (100 entries) — so repeated resolutions
  during a render never re-hit the filesystem.
- Nothing loads the whole asset library's file contents into memory; only
  metadata is held for the full library (cheap even at 10,000+ assets), file
  bytes are read on demand and capped by the LRU.

## Validation & the `npm run assets` report

Checks performed on every run:
- Missing `metadata.json`
- Invalid JSON in `metadata.json`
- Missing required fields (`id`/`name`/`category`)
- Zero variants declared
- A declared variant file that doesn't actually exist on disk
- Missing `colors`/`themes` (warnings, not errors)
- Duplicate `id` within a category

The CLI exits non-zero if any **error**-severity issue exists, so it's safe to
wire into a pre-commit hook or CI step later.

## AI auto-tagging (today: heuristic, designed to be swapped for an LLM later)

`AssetIndexer.autoTag()` is a pure function: asset in, `{tags, keywords,
autoTagged}` out. If an asset already has both tags and keywords authored,
it's returned unchanged. Otherwise it derives them from the id/name/category.
The signature is exactly what a real LLM-backed tagger would keep — swapping
the implementation later doesn't change any caller.

## Tests

```
npm test
```

32 tests across 6 files:
- `AssetScanner.test.ts` — missing metadata, invalid JSON, missing root, all handled without throwing
- `AssetIndexer.test.ts` — missing variant files, zero-variant assets, duplicate ids, category counts, auto-tagging
- `AssetVariants.test.ts` — exact match, fallback chain, format quality ranking, empty-variants safety
- `AssetSearch.test.ts` — spaced query matching, category scoping, typo tolerance, result limits
- `AssetResolver.test.ts` — exact resolution, theme-driven style preference, placeholder fallback (unknown asset + missing-on-disk file)
- `AssetEngine.integration.test.ts` — runs against the **real** `/assets` library shipped in this repo, including the spec's own "ChatGPT costs $20" example

Tests that need isolated fixtures use `__tests__/testFixtures.ts`
(`fs.mkdtempSync`-based temp asset trees) so they never touch or pollute the
real `/assets` library.
