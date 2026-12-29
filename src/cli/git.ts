// Reads a repository's files from disk ([WID-3](../../tickets/WID-3.md)).
import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { FileInput } from '../files.ts';
import { needsText, readSettings, SETTINGS_PATH } from '../settings.ts';
import { UsageError } from './usage.ts';

function git(folder: string, ...args: string[]): string {
  return execFileSync('git', ['-C', folder, ...args], { encoding: 'utf8', maxBuffer: 2 ** 30, stdio: ['ignore', 'pipe', 'pipe'] });
}

/** The root of the Git repository that a folder is in. */
export function findRoot(folder: string): string {
  try {
    return git(folder, 'rev-parse', '--show-toplevel').replace(/\r?\n$/, '');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw new UsageError('Widger needs Git, which could not be run');
    throw new UsageError(`${folder} is not in a Git repository`);
  }
}

/** Every file that Git doesn't ignore, committed or not, with the text of those that Widger reads. */
export function readFiles(root: string): FileInput[] {
  const listed = git(root, 'ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0');
  const paths = [...new Set(listed)].filter((path) => path !== '');
  const settings = readSettings(paths.includes(SETTINGS_PATH) ? readFileSync(join(root, SETTINGS_PATH), 'utf8') : undefined);
  return paths.flatMap((path): FileInput[] => {
    const stat = lstatSync(join(root, path), { throwIfNoEntry: false });
    // A deleted file is still listed until the deletion is staged. A folder here is a submodule.
    if (!stat || stat.isDirectory()) return [];
    if (stat.isSymbolicLink()) return [{ path, text: null }];
    return [needsText(path, settings) ? { path, text: readFileSync(join(root, path), 'utf8') } : { path }];
  });
}
