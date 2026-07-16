/**
 * `npm run assets` — scans /assets, rebuilds asset-index.json, generates
 * thumbnails, and prints a validation report. This is the "no manual
 * indexing, ever" contract made runnable.
 */
import fs from "fs";
import path from "path";
import { createDefaultAssetEngine } from "../asset-engine/AssetEngine";
import { generateAllThumbnails } from "../asset-engine/AssetThumbnails";

/**
 * Remotion serves staticFile() lookups from public/, but assets are authored
 * under /assets. Mirror every declared variant file into public/assets so
 * AssetLoader's publicPath values (computed relative to /assets) resolve at
 * render time without the renderer needing to know this split exists.
 */
function syncPublicAssets(studioRoot: string, assetIds: Array<{ category: string; id: string }>) {
  const src = path.join(studioRoot, "assets");
  const dest = path.join(studioRoot, "public", "assets");
  let copied = 0;
  for (const { category, id } of assetIds) {
    const srcDir = path.join(src, category, id);
    const destDir = path.join(dest, category, id);
    if (!fs.existsSync(srcDir)) continue;
    fs.mkdirSync(destDir, { recursive: true });
    for (const file of fs.readdirSync(srcDir)) {
      fs.copyFileSync(path.join(srcDir, file), path.join(destDir, file));
      copied += 1;
    }
  }
  return copied;
}

function main() {
  const studioRoot = path.resolve(__dirname, "..", "..");
  const engine = createDefaultAssetEngine(studioRoot);

  const index = engine.reindex();
  const copiedFiles = syncPublicAssets(
    studioRoot,
    index.assets.map((a) => ({ category: a.category, id: a.id }))
  );

  // Previews live OUTSIDE /assets so AssetScanner (which treats every folder under
  // /assets as a candidate asset) never mistakes a previews cache for asset data.
  const thumbnails = generateAllThumbnails(index.assets, path.join(studioRoot, "public", "previews"));
  const missingThumbnails = thumbnails.filter((t) => !t.generated);

  const errors = index.validationIssues.filter((i) => i.severity === "error");
  const warnings = index.validationIssues.filter((i) => i.severity === "warning");

  console.log("");
  console.log("SARION Studio — Asset Engine Report");
  console.log("=====================================");
  console.log(`Total assets:        ${index.totalAssets}`);
  console.log(`Categories:`);
  for (const [category, count] of Object.entries(index.categories).sort()) {
    console.log(`  - ${category.padEnd(14)} ${count}`);
  }
  console.log("");
  console.log(`Auto-tagged assets:  ${index.autoTaggedCount}`);
  console.log(`Duplicate ids:       ${index.duplicateIds.length}`);
  if (index.duplicateIds.length) {
    for (const dup of index.duplicateIds) console.log(`  ! ${dup}`);
  }
  console.log(`Scan issues:         ${index.scanIssues.length}`);
  for (const issue of index.scanIssues) console.log(`  ! ${issue.folder} — ${issue.reason}`);
  console.log(`Validation errors:   ${errors.length}`);
  for (const issue of errors) console.log(`  ✗ [${issue.assetId}] ${issue.reason}`);
  console.log(`Validation warnings: ${warnings.length}`);
  for (const issue of warnings) console.log(`  ~ [${issue.assetId}] ${issue.reason}`);
  console.log("");
  console.log(`Thumbnails generated: ${thumbnails.length - missingThumbnails.length}/${thumbnails.length}`);
  if (missingThumbnails.length) {
    console.log(`Thumbnails using placeholder (format not yet renderable):`);
    for (const t of missingThumbnails) console.log(`  ~ [${t.category}/${t.assetId}] ${t.reason}`);
  }
  console.log("");
  console.log(`Synced to public/:   ${copiedFiles} files -> public/assets`);
  console.log(`Index written to:    assets index @ ${path.join(studioRoot, "asset-index.json")}`);
  console.log("=====================================");

  if (errors.length > 0) {
    process.exitCode = 1;
  }
}

main();
