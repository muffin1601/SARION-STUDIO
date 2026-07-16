import fs from "fs";
import os from "os";
import path from "path";

/** Creates an isolated /assets tree in a temp dir so tests never touch the real asset library. */
export function makeFixtureAssetsRoot(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "sarion-assets-test-"));
  return root;
}

export function writeAsset(
  root: string,
  category: string,
  id: string,
  metadata: Record<string, unknown>,
  files: Record<string, string> = { "flat.svg": "<svg/>" }
) {
  const folder = path.join(root, category, id);
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, "metadata.json"), JSON.stringify(metadata, null, 2));
  for (const [file, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(folder, file), content);
  }
}

export function cleanup(root: string) {
  fs.rmSync(root, { recursive: true, force: true });
}
