// Finds the knowledge bases in a repository and reads their Markdown files
// (SPEC.md R-WID-1 to R-WID-3, [WID-2](../tickets/WID-2.md)).
import { parseFrontmatter } from '@immediately-run/mdx-plugins/frontmatter';
import type { FrontmatterError, ParsedFrontmatter } from '@immediately-run/mdx-plugins/frontmatter';
import { comparePaths, isInside, pathFrom, textOf, toFileMap } from './files.ts';
import type { FileInput, FileMap } from './files.ts';
import { globToRegExp } from './okforest.ts';
import { readSettings, SettingsError, SETTINGS_PATH } from './settings.ts';
import type { BaseSettings, Settings } from './settings.ts';

/** A Markdown file in a knowledge base. */
export interface MarkdownFile {
  /** The path from the repository root. */
  path: string;
  format: 'md' | 'mdx';
  /**
   * `page`: has a type. `index` and `log`: OKF's reserved names. `other`: has no type, or
   * frontmatter that can't be read.
   */
  kind: 'page' | 'index' | 'log' | 'other';
  text: string;
  /** Where the text after the frontmatter starts, as a position in `text`. */
  bodyStart: number;
  /** Empty when there is none, and when `error` is set. */
  frontmatter: ParsedFrontmatter;
  /** Why the frontmatter can't be read. */
  error?: FrontmatterError;
}

export interface Page extends MarkdownFile {
  kind: 'page';
  type: string;
}

export interface KnowledgeBase {
  /** The folder, from the repository root. `''` when it is the whole repository. */
  path: string;
  settings: BaseSettings;
  /** Every file that belongs to it, of any kind, by path from the repository root. */
  files: readonly string[];
  /** Its Markdown files, pages included. */
  markdown: readonly MarkdownFile[];
  pages: readonly Page[];
}

export interface Repository {
  settings: Settings;
  /** Every file that was passed in, also those outside the knowledge bases. */
  files: FileMap;
  bases: readonly KnowledgeBase[];
}

/**
 * Read a repository's knowledge bases. Settings come from `.widger/config.json` among the files,
 * unless they are passed in. Throws a `SettingsError` for settings that can't be used.
 */
export function readRepository(input: Iterable<FileInput>, given?: Settings): Repository {
  const inputs = [...input];
  const files = toFileMap(inputs);
  const sources = new Map(inputs.map((file) => [file.path, file]));
  const settings = given ?? readSettings(files.has(SETTINGS_PATH) ? textOf(files, SETTINGS_PATH) : undefined);
  const paths = [...files.keys()].sort(comparePaths);

  const found = settings.bases ?? discoverBases(files, paths, settings);
  const empty = found.filter((base) => !paths.some((path) => isInside(path, base.path)));
  if (empty.length > 0) throw new SettingsError(empty.map((base) => `bases names "${base.path}", which has no files`));

  // The longest path first, so that a file goes to the innermost knowledge base that holds it.
  const inner = [...found].sort((a, b) => b.path.length - a.path.length);
  const owned = new Map<object, string[]>(found.map((base) => [base, []]));
  for (const path of paths) {
    const base = inner.find((candidate) => isInside(path, candidate.path));
    if (base && !hasDotName(pathFrom(base.path, path))) owned.get(base)!.push(path);
  }

  const bases = found.map(({ path, ...rest }, i): KnowledgeBase => {
    const isExcluded = excluder(rest.exclude);
    const own = owned.get(found[i]!)!.filter((file) => !isExcluded(file));
    const markdown = own.filter((file) => MARKDOWN.test(file) && files.get(file) !== null).map((file) => readOnce(sources.get(file), file, textOf(files, file)));
    return { path, settings: rest, files: own, markdown, pages: markdown.filter((file): file is Page => file.kind === 'page') };
  });
  return { settings, files, bases: bases.sort((a, b) => comparePaths(a.path, b.path)) };
}

/**
 * Reading Markdown is most of the work. An app checks again after every edit and a move checks
 * twice, with the same objects for the files that didn't change, so those are read only once.
 */
function readOnce(source: FileInput | undefined, path: string, text: string): MarkdownFile {
  const known = source && readFiles.get(source);
  if (known && known.path === path && known.text === text) return known;
  const file = readMarkdown(path, text);
  if (source) readFiles.set(source, file);
  return file;
}

const readFiles = new WeakMap<FileInput, MarkdownFile>();

/** The Markdown file at a path, inside a knowledge base or not. Undefined for anything else. */
export function markdownAt(repository: Repository, path: string): MarkdownFile | undefined {
  let known = markdownFiles.get(repository);
  if (!known) markdownFiles.set(repository, (known = new Map(repository.bases.flatMap((base) => base.markdown.map((file) => [file.path, file] as const)))));
  const file = known.get(path);
  const text = repository.files.get(path);
  if (file || typeof text !== 'string' || !MARKDOWN.test(path)) return file;
  const read = readMarkdown(path, text);
  known.set(path, read);
  return read;
}

const markdownFiles = new WeakMap<Repository, Map<string, MarkdownFile>>();

/** Whether a path is a file, or a folder with files in it. */
export function exists(repository: Repository, path: string): boolean {
  if (path === '' || repository.files.has(path)) return true;
  let known = folders.get(repository);
  if (!known) {
    known = new Set<string>();
    for (const file of repository.files.keys()) {
      for (let at = file.lastIndexOf('/'); at > 0 && !known.has(file.slice(0, at)); at = file.lastIndexOf('/', at - 1)) known.add(file.slice(0, at));
    }
    folders.set(repository, known);
  }
  return known.has(path);
}

const folders = new WeakMap<Repository, Set<string>>();

const MARKDOWN = /\.mdx?$/;

/** R-WID-3: without `bases`, a folder is a knowledge base when its `index.md` has `okf_version`. */
function discoverBases(files: FileMap, paths: readonly string[], settings: Settings): (BaseSettings & { path: string })[] {
  const { spec: _spec, idKey: _idKey, bases: _bases, ...own } = settings;
  const isExcluded = excluder(own.exclude);
  return paths
    .filter((path) => /(^|\/)index\.md$/.test(path) && !hasDotName(path) && !isExcluded(path))
    .filter((path) => files.get(path) !== null && hasOkfVersion(textOf(files, path)))
    .map((path) => ({ ...own, path: path.slice(0, -'/index.md'.length) }));
}

function hasOkfVersion(text: string): boolean {
  const { data, content, error } = parseFrontmatter(text);
  // With broken frontmatter it still counts, so that `check` reports the fault and doesn't skip the folder.
  if (error) return /^okf_version[ \t]*:/m.test(text.slice(0, text.length - content.length));
  return (data['okf_version'] ?? null) !== null;
}

export function readMarkdown(path: string, text: string): MarkdownFile | Page {
  const { data, content, error } = parseFrontmatter(text);
  const [, name, extension] = /([^/]*)\.(mdx?)$/.exec(path)!;
  const file = { path, format: extension as 'md' | 'mdx', text, bodyStart: text.length - content.length, frontmatter: data, ...(error ? { error } : {}) };
  if (name === 'index' || name === 'log') return { ...file, kind: name };
  const type = data['type'];
  return typeof type === 'string' && type.trim() !== '' ? { ...file, kind: 'page', type } : { ...file, kind: 'other' };
}

/** OKF leaves out every file and folder whose name starts with a dot. */
function hasDotName(path: string): boolean {
  return path.split('/').some((name) => name.startsWith('.'));
}

/** A pattern leaves out what it matches, and everything in a folder that it matches. */
function excluder(patterns: readonly string[]): (path: string) => boolean {
  const matchers = patterns.map(globToRegExp);
  return (path) => {
    const names = path.split('/');
    return names.some((_, i) => {
      const part = names.slice(0, i + 1).join('/');
      return matchers.some((matcher) => matcher.test(part));
    });
  };
}
