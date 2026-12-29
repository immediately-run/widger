// Lists pages, makes new ones and changes their fields (spec/TOOL_SPEC.md R-WID-21, [WID-7](../tickets/WID-7.md)).
import { causedBy, check } from './check.ts';
import { normalizePath } from './files.ts';
import type { Change, FileInput } from './files.ts';
import { changeFields, EditError, renderValue } from './fields.ts';
import type { FieldChanges, FrontmatterValue } from './fields.ts';
import { idsOf, newId, readId, sameId, withId } from './ids.ts';
import type { RandomBytes } from './ids.ts';
import { baseOf } from './links.ts';
import { escapeText } from './markdown.ts';
import { readMarkdown, readRepository } from './repository.ts';
import type { Page } from './repository.ts';
import type { Settings } from './settings.ts';

export interface PageSummary {
  /** The page, from the repository root. */
  path: string;
  /** The folder of its knowledge base. */
  base: string;
  id?: string;
  type: string;
  title?: string;
  description?: string;
  tags: readonly string[];
  /** `stable` unless the page says something else, as in OKF. */
  status: string;
}

export interface PageFilter {
  id?: string;
  type?: string;
  tag?: string;
  status?: string;
  /** The folder of a knowledge base. */
  base?: string;
}

/** The pages that meet every part of the filter, in the order of their paths. */
export function listPages(files: Iterable<FileInput>, filter: PageFilter = {}, settings?: Settings): PageSummary[] {
  const repository = readRepository(files, settings);
  const wantedBase = filter.base === undefined ? undefined : normalizePath(filter.base);
  if (filter.base !== undefined && !repository.bases.some((base) => base.path === wantedBase)) {
    throw new EditError(`"${filter.base}" is not a knowledge base. There is ${repository.bases.map((base) => base.path || '.').join(', ') || 'none'}`);
  }
  return repository.bases
    .filter((base) => wantedBase === undefined || base.path === wantedBase)
    .flatMap((base) => base.pages.map((page): PageSummary => {
      const own = readId(page, repository.settings.idKey);
      const text = (key: string): string | undefined => (typeof page.frontmatter[key] === 'string' ? page.frontmatter[key] : undefined);
      const [title, description] = [text('title'), text('description')];
      const tags = page.frontmatter['tags'];
      return {
        path: page.path,
        base: base.path,
        ...(own.state === 'valid' ? { id: own.id } : {}),
        type: page.type,
        ...(title === undefined ? {} : { title }),
        ...(description === undefined ? {} : { description }),
        tags: Array.isArray(tags) ? tags.filter((tag) => typeof tag === 'string') : [],
        status: text('status') ?? 'stable',
      };
    }))
    .filter((page) => filter.id === undefined || (page.id !== undefined && sameId(page.id) === sameId(filter.id)))
    .filter((page) => filter.type === undefined || page.type === filter.type)
    .filter((page) => filter.tag === undefined || page.tags.includes(filter.tag))
    .filter((page) => filter.status === undefined || page.status === filter.status);
}

export interface NewPage {
  /** Where to put it, from the repository root. The extension decides between `.md` and `.mdx`. */
  path: string;
  type: string;
  title: string;
  /** More frontmatter fields. */
  fields?: Readonly<Record<string, FrontmatterValue>>;
}

export interface NewPageOptions {
  settings?: Settings;
  /** The source of the ID. */
  random: RandomBytes;
}

/**
 * A new page with an ID. Throws an `EditError` when `check` would report an error for it, other
 * than an index that has to be generated again.
 */
export function newPage(files: Iterable<FileInput>, { path, type, title, fields = {} }: NewPage, { settings, random }: NewPageOptions): Change {
  const input = [...files];
  const repository = readRepository(input, settings);
  if (normalizePath(path) !== path || !/\.mdx?$/.test(path)) throw new EditError(`"${path}" is not a path for a page. It has to end with .md or .mdx`);
  if (/(^|\/)(index|log)\.mdx?$/.test(path)) throw new EditError(`${path} can't be a page, because OKF reserves the names index and log`);
  if (repository.files.has(path)) throw new EditError(`${path} exists already`);
  if (!baseOf(repository, path)) throw new EditError(`${path} is not in a knowledge base. There is ${repository.bases.map((base) => base.path || '.').join(', ') || 'none'}`);
  if (type.trim() === '') throw new EditError('A page needs a type');

  const { idKey } = repository.settings;
  const lines = Object.entries({ type, title }).map(([key, value]) => `${key}: ${renderValue(value)}\n`);
  const start = readMarkdown(path, `---\n${lines.join('')}---\n\n# ${escapeText(title)}\n`);
  const text = changeFields(start, fields);
  const withFields = readMarkdown(path, text);
  if (readId(withFields, idKey).state !== 'missing') throw new EditError('Leave out the ID. A new page gets one of its own');
  const change = { path, text: withId(withFields, idKey, newId(random, idsOf(repository))) ?? '' };

  const result = [...input, { path, text: change.text }];
  if (!readRepository(result, settings).bases.some((base) => base.pages.some((page) => page.path === path))) {
    throw new EditError(`${path} would not be read as a page: the settings exclude it, a name in it starts with a dot, or its type is empty`);
  }
  const options = settings ? { settings } : {};
  const errors = causedBy(check(input, options), check(result, options)).filter((finding) => finding.severity === 'error' && finding.rule !== 'index-stale');
  if (errors.length > 0) throw new EditError(errors.map((finding) => finding.message).join('\n'));
  return change;
}

/** Change fields of one page. Undefined when the page has these values already. */
export function setFields(files: Iterable<FileInput>, path: string, changes: FieldChanges, settings?: Settings): Change | undefined {
  const repository = readRepository(files, settings);
  const { idKey } = repository.settings;
  const page = repository.bases.flatMap((base) => base.pages).find((candidate) => candidate.path === path);
  if (!page) throw new EditError(`${path} is not a page of a knowledge base`);
  const text = changeFields(page, changes);
  if (text === page.text) return undefined;
  const changed = readMarkdown(path, text);
  if (changed.kind !== 'page') throw new EditError('A page needs a type');
  if (!sameIdState(page, changed as Page, idKey)) throw new EditError(`${idKey} can't be set. An ID never changes, and widger check --fix adds a missing one`);
  return { path, text };
}

const sameIdState = (a: Page, b: Page, idKey: string): boolean => JSON.stringify(readId(a, idKey)) === JSON.stringify(readId(b, idKey));
