// Reads a repository's files from disk ([WID-3](../../tickets/WID-3.md)).
import { execFileSync } from 'node:child_process';
import { accessSync, constants, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import type { Change, FileInput } from '../files.ts';
import { pageIds } from '../ids.ts';
import type { PageId } from '../ids.ts';
import { needsText, readSettings, SETTINGS_PATH, SettingsError } from '../settings.ts';
import { UsageError } from './usage.ts';

function git(folder: string, ...args: string[]): string {
  return execFileSync('git', ['-C', folder, ...args], { encoding: 'utf8', maxBuffer: 2 ** 30, stdio: ['ignore', 'pipe', 'pipe'] });
}

/** The output of a Git command that is allowed to fail, or undefined if it did. */
function tryGit(folder: string, ...args: string[]): string | undefined {
  try {
    return git(folder, ...args).trim();
  } catch {
    return undefined;
  }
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

/** A path that was typed in a folder, from the repository root. */
export function fromRoot(root: string, folder: string, path: string): string {
  const found = relative(realpathSync(root), resolve(realpathSync(folder), path)).split(sep).join('/');
  if (found === '..' || found.startsWith('../')) throw new UsageError(`${path} is outside the repository`);
  return found;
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

export interface DiskChanges {
  /** The files to write, by the paths they have after the moves. */
  changes: readonly Change[];
  moves?: readonly { from: string; to: string }[];
  removed?: readonly string[];
}

/** Write changes to disk. Checks them all first, and writes none if one can't be written. */
export function writeChanges(root: string, before: readonly FileInput[], { changes, moves = [], removed = [] }: DiskChanges): void {
  const texts = new Map(before.map(({ path, text }) => [path, text]));
  const oldPaths = new Map(moves.map(({ from, to }) => [to, from]));
  for (const { from, to } of moves) {
    if (!lstatSync(join(root, from), { throwIfNoEntry: false })) throw new UsageError(`${from} is gone. Nothing was changed`);
    checkNewPath(root, to, from);
  }
  for (const change of [...changes, ...removed.map((path) => ({ path }))]) {
    // A stub is written where a file is moved away, so it replaces nothing.
    if (moves.some(({ from }) => from === change.path)) continue;
    const path = oldPaths.get(change.path) ?? change.path;
    if (!texts.has(path)) {
      checkNewPath(root, path);
      continue;
    }
    // Also differs for a file that isn't UTF-8, where writing the text would change other bytes.
    if (!readFileSync(join(root, path)).equals(Buffer.from(texts.get(path) ?? ''))) {
      throw new UsageError(`${path} was changed by something else just now, or isn't UTF-8. Nothing was written`);
    }
    try {
      accessSync(join(root, path), constants.W_OK);
    } catch {
      throw new UsageError(`${path} can't be written. Nothing was written`);
    }
  }
  for (const { from, to } of moves) {
    mkdirSync(dirname(join(root, to)), { recursive: true });
    renameSync(join(root, from), join(root, to));
  }
  for (const path of removed) unlinkSync(join(root, path));
  for (const path of removed) removeEmptyFolders(root, dirname(path));
  for (const { from } of moves) removeEmptyFolders(root, dirname(from));
  for (const { path, text } of changes) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
}

export const isIgnored = (root: string, path: string): boolean => tryGit(root, 'check-ignore', '--', path) !== undefined;

function checkNewPath(root: string, path: string, from?: string): void {
  const [there, old] = [path, from].map((name) => (name === undefined ? undefined : lstatSync(join(root, name), { throwIfNoEntry: false })));
  // On a disk that ignores case, a.md is there already when A.md is renamed to it.
  const isSameFile = there !== undefined && there.ino === old?.ino && there.dev === old.dev;
  if (there && !isSameFile) throw new UsageError(`${path} exists already. Nothing was written`);
  if (isIgnored(root, path)) throw new UsageError(`${path} would be ignored by Git. Nothing was written`);
}

/** Git doesn't keep empty folders, so a move takes them away too. */
function removeEmptyFolders(root: string, folder: string): void {
  for (let path = folder; path !== '.' && path !== ''; path = dirname(path)) {
    const full = join(root, path);
    if (!existsSync(full)) continue;
    if (readdirSync(full).length > 0) return;
    rmdirSync(full);
  }
}

/** The page IDs at the commit where the current branch left `ref` (R-WID-18). */
export function idsAtBase(root: string, ref: string): PageId[] {
  const target = ref.startsWith('-') ? undefined : tryGit(root, 'rev-parse', '--verify', '--quiet', `${ref}^{commit}`);
  if (!target) throw new UsageError(`Git knows no branch or commit "${ref}". In CI, fetch the full history and use a name such as origin/main`);
  const commit = tryGit(root, 'merge-base', target, 'HEAD');
  if (!commit) throw new UsageError(`Git can't tell where this branch left "${ref}". In CI, fetch the full history`);

  const entries = git(root, 'ls-tree', '-r', '-z', '--full-tree', commit).split('\0').flatMap((line) => {
    const [, mode, type, hash, path] = /^(\d+) (\w+) (\w+)\t([^]*)$/.exec(line) ?? [];
    return type === 'blob' ? [{ path: path!, hash: hash!, isLink: mode === '120000' }] : [];
  });
  const own = entries.find((entry) => entry.path === SETTINGS_PATH && !entry.isLink);
  const files = (needs: (path: string) => boolean): FileInput[] => {
    const wanted = entries.filter((entry) => !entry.isLink && needs(entry.path));
    const texts = readBlobs(root, wanted.map((entry) => entry.hash));
    const byPath = new Map(wanted.map((entry, i) => [entry.path, texts[i]!]));
    return entries.map(({ path, isLink }) => (byPath.has(path) ? { path, text: byPath.get(path)! } : isLink ? { path, text: null } : { path }));
  };
  // The settings of that commit, so that a branch can't hide a lost ID by changing `idKey`.
  try {
    const settings = readSettings(own ? readBlobs(root, [own.hash])[0] : undefined);
    return pageIds(files((path) => needsText(path, settings)), settings);
  } catch (error) {
    if (!(error instanceof SettingsError)) throw error;
    throw new UsageError(`The settings can't be used at ${commit.slice(0, 10)}, where this branch left "${ref}". Leave out --against until they are corrected there`);
  }
}

function readBlobs(root: string, hashes: readonly string[]): string[] {
  if (hashes.length === 0) return [];
  const output = execFileSync('git', ['-C', root, 'cat-file', '--batch'], { input: `${hashes.join('\n')}\n`, maxBuffer: 2 ** 30 });
  const texts: string[] = [];
  // Each one is "<hash> <type> <size>", a new line, the content and another new line.
  for (let at = 0; at < output.length; ) {
    const headerEnd = output.indexOf(10, at);
    const size = Number(output.toString('utf8', at, headerEnd).split(' ')[2]);
    texts.push(output.toString('utf8', headerEnd + 1, headerEnd + 1 + size));
    at = headerEnd + size + 2;
  }
  return texts;
}
