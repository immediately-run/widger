// The files a caller hands in, and the paths they go by ([WID-2](../tickets/WID-2.md)).

/** One file of the repository. */
export interface FileInput {
  /** The path from the repository root, with `/` between folders. */
  path: string;
  /**
   * The text of a file that `needsText` asks for. Leave it out for any other file, which only has
   * to exist. `null` is for a symbolic link: it exists, and is never read as a page.
   */
  text?: string | null;
}

/** Every file of the repository by its path, with its text as in `FileInput`. */
export type FileMap = ReadonlyMap<string, string | null | undefined>;

/** A file to write, whole. */
export interface Change {
  path: string;
  text: string;
}

/** New text for a part of a file. */
export interface Edit {
  start: number;
  end: number;
  text: string;
}

/** The text after some edits, which must not overlap. */
export function applyEdits(text: string, edits: readonly Edit[]): string {
  let result = '';
  let at = 0;
  for (const edit of [...edits].sort((a, b) => a.start - b.start)) {
    if (edit.start < at) throw new Error('Two edits change the same text');
    result += text.slice(at, edit.start) + edit.text;
    at = edit.end;
  }
  return result + text.slice(at);
}

/** The files as they are after some changes. */
export function withChanges(files: Iterable<FileInput>, changes: readonly Change[]): FileInput[] {
  const changed = new Map(changes.map((change) => [change.path, change]));
  return [...files].map((file) => changed.get(file.path) ?? file);
}

export function toFileMap(files: Iterable<FileInput>): FileMap {
  const map = new Map<string, string | null | undefined>();
  for (const { path, text } of files) {
    if (normalizePath(path) !== path || path === '') {
      throw new Error(`"${path}" is not a path from the repository root, such as "docs/index.md"`);
    }
    if (map.has(path)) throw new Error(`"${path}" is in the files twice`);
    map.set(path, text);
  }
  return map;
}

/** The text of a file that has to be text. */
export function textOf(files: FileMap, path: string): string {
  const text = files.get(path);
  if (typeof text !== 'string') throw new Error(`"${path}" was passed in without its text`);
  return text;
}

/**
 * A path from the repository root in its one form: no `.` parts and no `/` at the end. The root is
 * `''`. Undefined for a path that is absolute, leaves the repository or isn't written with `/`.
 */
export function normalizePath(path: string): string | undefined {
  if (path.startsWith('/') || path.includes('\\')) return undefined;
  const parts = path.split('/').filter((part) => part !== '' && part !== '.');
  return parts.includes('..') ? undefined : parts.join('/');
}

export function isInside(path: string, folder: string): boolean {
  return folder === '' || path.startsWith(`${folder}/`);
}

/** `path` as seen from a folder that holds it. */
export function pathFrom(folder: string, path: string): string {
  return folder === '' ? path : path.slice(folder.length + 1);
}

/** The order of paths in every result: the same on every machine, whatever its language. */
export function comparePaths(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
