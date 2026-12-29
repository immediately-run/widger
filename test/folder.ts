import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after } from 'node:test';

const folders: string[] = [];
after(() => folders.forEach((folder) => rmSync(folder, { recursive: true, force: true })));

/** A new folder on disk with these files, in a Git repository of its own. It is deleted after the tests. */
export function folder(texts: Record<string, string>, { git = true } = {}): string {
  const root = mkdtempSync(join(tmpdir(), 'widger-'));
  folders.push(root);
  if (git) execFileSync('git', ['init', '-q', root]);
  for (const [path, text] of Object.entries(texts)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}
