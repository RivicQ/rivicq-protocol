import { mkdir, readdir, copyFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../../..');
const sourceDir = path.join(repoRoot, 'docs');
const targetDir = path.join(here, '../public/docs');

if (!existsSync(sourceDir)) {
  console.warn('[sync-docs] docs/ directory not found; skipping.');
  process.exit(0);
}

await mkdir(targetDir, { recursive: true });
const entries = await readdir(sourceDir, { withFileTypes: true });
let copied = 0;
for (const entry of entries) {
  if (!entry.isFile() || !entry.name.endsWith('.md')) continue;
  await copyFile(path.join(sourceDir, entry.name), path.join(targetDir, entry.name));
  copied += 1;
}
console.log(`[sync-docs] copied ${copied} documentation files to public/docs`);
