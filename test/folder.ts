import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after } from 'node:test';
import { needsText, readSettings } from '../src/index.ts';
import type { FileInput } from '../src/index.ts';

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

/** Google's sample knowledge bases. */
export function google(): FileInput[] {
  const root = new URL('google-bundles/', import.meta.url).pathname;
  const settings = readSettings(undefined);
  return readdirSync(root, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry): FileInput => {
    const path = `${entry.parentPath}/${entry.name}`.slice(root.length).replace(/^\//, '');
    return needsText(path, settings) ? { path, text: readFileSync(root + path, 'utf8') } : { path };
  });
}

/** Every file in a folder with its text, without Git's own. */
export const onDisk = (root: string): Record<string, string> =>
  Object.fromEntries(readdirSync(root, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile() && !/\/\.git(\/|$)/.test(entry.parentPath)).map((entry) => [join(entry.parentPath, entry.name).slice(root.length + 1), readFileSync(join(entry.parentPath, entry.name), 'utf8')]).sort(([a], [b]) => (a! < b! ? -1 : 1)));
