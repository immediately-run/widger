// Moves a page or folder, and corrects every link that it affects (SPEC.md R-WID-23, [WID-8](../tickets/WID-8.md)).
import { isScalar } from 'yaml';
import { check } from './check.ts';
import type { CheckResult, Finding } from './check.ts';
import { applyEdits, comparePaths, isInside, normalizePath, pathFrom } from './files.ts';
import type { Change, Edit, FileInput } from './files.ts';
import { EditError, lineEnd, renderValue } from './fields.ts';
import { frontmatterBlock } from './frontmatter.ts';
import { idsOf, newId, readId, withId } from './ids.ts';
import type { RandomBytes } from './ids.ts';
import { baseOf, referencesOf, resolve, retarget } from './links.ts';
import type { Reference } from './links.ts';
import { contentOf, linesBefore, visit } from './markdown.ts';
import { pageLinksOf, pageWithId, tagsOf } from './mdx.ts';
import { exists, markdownAt, readMarkdown, readRepository } from './repository.ts';
import type { KnowledgeBase, MarkdownFile, Page, Repository } from './repository.ts';
import type { Settings } from './settings.ts';

export interface MoveOptions {
  settings?: Settings;
  /** Leave a deprecated page at each old path, which points to the new one. */
  stub?: boolean;
  /** The source of the stubs' IDs. */
  random: RandomBytes;
}

export interface MoveResult {
  /** The files to rename. */
  moves: readonly { from: string; to: string }[];
  /** The files to write after that, by the paths they then have. */
  changes: readonly Change[];
  /** HTML links that the move breaks. They are left for a person to correct. */
  htmlLinks: readonly { path: string; line: number; url: string }[];
  /** Links in the moved pages that were broken already. They stay as they were. */
  brokenBefore: readonly { path: string; line: number; url: string }[];
  /** Warnings that `check` gives after the move and didn't give before, such as `page-unlisted`. */
  warnings: readonly Finding[];
}

/** Work out a move. Throws an `EditError`, and changes nothing, when it can't be done completely. */
export function move(files: Iterable<FileInput>, from: string, to: string, options: MoveOptions): MoveResult {
  const input = [...files];
  const repository = readRepository(input, options.settings);
  const moves = plannedMoves(repository, from, to);
  const renamed = new Map(moves.map((entry) => [entry.from, entry.to]));
  /** Where a file or folder is after the move. */
  const after = (path: string): string => renamed.get(path) ?? (path === from || isInside(path, from) ? joinPath(to, pathFrom(from, `${path}/`).slice(0, -1)) : path);
  // The knowledge bases themselves stay where they are.
  const baseAfter = (path: string): KnowledgeBase | undefined => baseOf(repository, after(path));

  const changes: Change[] = [];
  const htmlLinks: { path: string; line: number; url: string }[] = [];
  const brokenBefore: { path: string; line: number; url: string }[] = [];
  const ids = idsOf(repository);
  const mentions = mentionOf(from);
  for (const [path, text] of repository.files) {
    // Reading every page of a large repository is slow. A link to a moved file has its name in it.
    if (typeof text !== 'string' || !/\.mdx?$/.test(path) || !(renamed.has(path) || baseOf(repository, path) || mentions(text))) continue;
    const file = markdownAt(repository, path)!;
    const base = baseOf(repository, path);
    const newPath = after(path);
    const newRoot = baseAfter(path)?.path ?? '';
    const references = referencesOf(file, base);
    /** Where each link has to lead afterwards. */
    const wanted = references.map(({ target }) => (target.kind === 'path' && exists(repository, target.path) ? after(target.path) : undefined));

    const edits = references.flatMap((reference, i): Edit[] => {
      const { url, target, line } = reference;
      const leadsTo = wanted[i];
      if (leadsTo === undefined) {
        if (target.kind !== 'external' && renamed.has(path)) brokenBefore.push({ path: newPath, line, url });
        return [];
      }
      const now = resolve(url, newPath, newRoot);
      if (now.kind === 'path' && now.path === leadsTo) return [];
      return [editFor(file, reference, retarget(url, newPath, newRoot, leadsTo))];
    });
    if (base) edits.push(...outOfPageLinks(file, base, (id) => {
      const target = pageWithId(ids, base, id);
      return target === undefined || baseAfter(target) === baseAfter(path);
    }));
    htmlLinks.push(...brokenHtmlLinks(repository, file, base?.path ?? '', newPath, newRoot, after));
    if (edits.length === 0) continue;

    const changed = applyEdits(file.text, edits);
    confirmLinks(readMarkdown(newPath, changed), baseAfter(path), references, wanted);
    changes.push({ path: newPath, text: changed });
  }

  if (options.stub) changes.push(...stubs(repository, moves, options.random));
  const edits = { moves, changes: changes.sort((a, b) => comparePaths(a.path, b.path)), htmlLinks, brokenBefore };
  return { ...edits, warnings: confirmPages(repository, input, edits, options, after) };
}

/** The files as they are after a move. */
export function afterMove(files: Iterable<FileInput>, { moves, changes }: Pick<MoveResult, 'moves' | 'changes'>): FileInput[] {
  const renamed = new Map(moves.map((entry) => [entry.from, entry.to]));
  const result = new Map<string, FileInput>();
  for (const file of files) {
    const path = renamed.get(file.path);
    result.set(path ?? file.path, path === undefined ? file : { ...file, path });
  }
  for (const change of changes) result.set(change.path, change);
  return [...result.values()];
}

function plannedMoves(repository: Repository, from: string, to: string): { from: string; to: string }[] {
  for (const path of [from, to]) {
    if (path === '' || normalizePath(path) !== path) throw new EditError(`"${path}" is not a path from the repository root, such as "docs/page.md"`);
  }
  const { files } = repository;
  const isFile = files.has(from);
  const paths = isFile ? [from] : [...files.keys()].filter((path) => isInside(path, from));
  if (paths.length === 0) throw new EditError(`There is no file or folder ${from}`);
  if (from === to) throw new EditError(`${from} is there already`);
  if (isInside(to, from)) throw new EditError(isFile ? `${from} is a file, and can't hold another one` : `${from} can't be moved into itself`);

  const inner = repository.bases.find((base) => base.path === from || isInside(base.path, from));
  if (inner) throw new EditError(`${inner.path} is a knowledge base of its own. Widger moves pages and folders inside knowledge bases, and not whole ones`);
  if (!baseOf(repository, from)) throw new EditError(`${from} is not in a knowledge base`);
  if (!baseOf(repository, to)) throw new EditError(`${to} is not in a knowledge base`);
  if (exists(repository, to)) throw new EditError(`${to} exists already`);
  const parent = to.split('/').map((_, i, parts) => parts.slice(0, i).join('/')).find((folder) => files.has(folder));
  if (parent !== undefined) throw new EditError(`${parent} is a file, and can't hold another one`);

  if (isFile) {
    const file = markdownAt(repository, from);
    if (file?.kind === 'index' || file?.kind === 'log') throw new EditError(`${from} belongs to its folder. Move the folder`);
    if (/(^|\/)(index|log)\.mdx?$/.test(to)) throw new EditError(`${to} can't be a page, because OKF reserves the names index and log`);
    if (file?.kind === 'page' && !/\.mdx?$/.test(to)) throw new EditError(`${to} has to end with .md or .mdx to stay a page`);
    if (file?.format === 'mdx' && to.endsWith('.md') && tagsOf(file).length > 0) throw new EditError(`${from} uses components, which work only in .mdx pages`);
  }
  return paths.map((path) => ({ from: path, to: isFile ? to : joinPath(to, pathFrom(from, path)) }));
}

const joinPath = (folder: string, path: string): string => (path === '' ? folder : `${folder}/${path}`);

/** Whether a text can have a link to a path. It may say yes for one that hasn't. */
function mentionOf(path: string): (text: string) => boolean {
  const name = path.slice(path.lastIndexOf('/') + 1);
  // In a link, letters can be encoded (`%20`) or escaped (`\_`). An entity such as `&amp;` is only needed for `&`.
  if (name.includes('&')) return () => true;
  return (text) => {
    if (text.includes(name)) return true;
    if (!/[%\\]/.test(text)) return false;
    const plain = text.replace(/\\([!-/:-@[-`{-~])/g, '$1').replace(/(?:%[0-9a-f]{2})+/gi, (encoded) => {
      try {
        return decodeURIComponent(encoded);
      } catch {
        return encoded;
      }
    });
    return plain.includes(name);
  };
}

function editFor(file: MarkdownFile, { from }: Reference, url: string): Edit {
  if ('link' in from) return { start: from.link.start, end: from.link.end, text: url };
  const { document, start } = frontmatterBlock(file);
  const node = document.getIn(from.keys, true);
  if (!isScalar(node) || !node.range) throw new EditError(`${from.field} in ${file.path} is written in a way that Widger can't correct. Write the path itself there first`);
  const quote = node.type === 'QUOTE_DOUBLE' || node.type === 'QUOTE_SINGLE' ? node.type : undefined;
  // Inside `[ ]` and `{ }`, a comma would end the value.
  const text = quote === undefined && url.includes(',') ? renderValue(url, 'QUOTE_DOUBLE') : renderValue(url, quote);
  const written = file.text.slice(start + node.range[0], start + node.range[1]);
  return { start: start + node.range[0], end: start + node.range[1], text: text + (/\s*$/.exec(written)?.[0] ?? '') };
}

/** Takes the `PageLink` tag off links that would lead to another knowledge base, where an ID can't be used. */
function outOfPageLinks(file: MarkdownFile, base: KnowledgeBase, stays: (id: string) => boolean): Edit[] {
  return pageLinksOf(file, base).valid.filter(({ id }) => !stays(id)).flatMap(({ tag, link }): Edit[] => {
    const [start, end] = [tag.position!.start.offset! + file.bodyStart, tag.position!.end.offset! + file.bodyStart];
    // The link's text and brackets are around its target, so the tags end before and start after them.
    const opening = file.text.indexOf('>', start) + 1;
    const closing = file.text.lastIndexOf('</', end);
    if (opening > link.start || closing < link.end) return [];
    return [{ start, end: opening, text: '' }, { start: closing, end, text: '' }];
  });
}

/** After the edits, every link has to lead where the move put its target. */
function confirmLinks(file: MarkdownFile, base: KnowledgeBase | undefined, before: readonly Reference[], wanted: readonly (string | undefined)[]): void {
  const now = referencesOf(file, base);
  const wrong = before.findIndex((_, i) => {
    const target = now[i]?.target;
    return wanted[i] !== undefined && !(target?.kind === 'path' && target.path === wanted[i]);
  });
  if (now.length !== before.length) throw new EditError(`The links in ${file.path} would not all be read after the move. Nothing can be moved until they are written in a simpler way`);
  if (wrong !== -1) throw new EditError(`The link "${before[wrong]!.url}" in ${file.path} is written in a way that Widger can't correct`);
}

/** After the move, every page has to be there with its ID, and `check` may not report a new error. Returns the new warnings. */
function confirmPages(before: Repository, input: readonly FileInput[], result: Pick<MoveResult, 'moves' | 'changes'>, { settings, stub }: MoveOptions, after: (path: string) => string): Finding[] {
  const files = afterMove(input, result);
  const now = readRepository(files, settings);
  const { idKey } = before.settings;
  const pagesNow = new Map(now.bases.flatMap((base) => base.pages.map((page) => [page.path, page] as const)));
  for (const page of before.bases.flatMap((base) => base.pages)) {
    const moved = pagesNow.get(after(page.path));
    if (!moved) throw new EditError(`${after(page.path)} would not be read as a page: the settings exclude it, or a name in it starts with a dot`);
    if (JSON.stringify(readId(moved, idKey)) !== JSON.stringify(readId(page, idKey))) throw new EditError(`${page.path} would lose its ID`);
  }
  const options = settings ? { settings } : {};
  const caused = causedByMove(check(input, options), check(files, options), after);
  const errors = caused.filter((finding) => finding.severity === 'error');
  if (errors.length > 0) {
    throw new EditError([`${stub ? 'The move and its stubs' : 'The move'} would give new errors:`, ...errors.map(({ path, line, message }) => `  ${path}${line === undefined ? '' : `:${line}`}: ${message}`)].join('\n'));
  }
  return caused;
}

/** The findings that a move adds. One that only moved along with its page is not new. */
export function causedByMove(before: CheckResult, now: CheckResult, after: (path: string) => string): Finding[] {
  const known = new Map<string, number>();
  for (const { rule, path } of before.findings) known.set(`${rule} ${after(path)}`, (known.get(`${rule} ${after(path)}`) ?? 0) + 1);
  return now.findings.filter(({ rule, path }) => {
    const left = known.get(`${rule} ${path}`) ?? 0;
    known.set(`${rule} ${path}`, left - 1);
    return left <= 0;
  });
}

function stubs(repository: Repository, moves: MoveResult['moves'], random: RandomBytes): Change[] {
  const { idKey } = repository.settings;
  const taken = new Set(idsOf(repository).keys());
  return moves.flatMap(({ from, to }): Change[] => {
    const page = markdownAt(repository, from);
    if (page?.kind !== 'page') return [];
    const root = baseOf(repository, from)!.path;
    const target = retarget('page', from, root, to);
    const { type } = page as Page;
    const title = typeof page.frontmatter['title'] === 'string' ? page.frontmatter['title'] : to.slice(to.lastIndexOf('/') + 1).replace(/\.mdx?$/, '');
    const fields = { type, title, status: 'deprecated', superseded_by: target };
    const end = lineEnd(page);
    const lines = ['---', ...Object.entries(fields).map(([key, value]) => `${key}: ${renderValue(value)}`), '---', '', `This page is now at [${escapeText(title)}](${target}).`, ''];
    const id = newId(random, taken);
    taken.add(id);
    const text = withId(readMarkdown(from, lines.join(end)), idKey, id);
    if (text === undefined) throw new EditError(`A stub for ${from} can't be written`);
    return [{ path: from, text }];
  });
}

/** Text that Markdown and MDX show as it is. */
export const escapeText = (text: string): string => text.replace(/\s+/g, ' ').replace(/[\\`*_[\]<>{}#]/g, '\\$&');

/** Links in HTML, such as `<a href>`, that lead somewhere now and won't after the move. */
function brokenHtmlLinks(repository: Repository, file: MarkdownFile, root: string, newPath: string, newRoot: string, after: (path: string) => string): MoveResult['htmlLinks'] {
  const found: { path: string; line: number; url: string }[] = [];
  const add = (url: string, line: number): void => {
    const target = resolve(url, file.path, root);
    if (target.kind !== 'path' || !exists(repository, target.path)) return;
    const now = resolve(url, newPath, newRoot);
    if (now.kind !== 'path' || now.path !== after(target.path)) found.push({ path: newPath, line, url });
  };
  const before = linesBefore(file);
  visit(contentOf(file).tree, (node) => {
    const line = (node.position?.start.line ?? 1) + before;
    if (node.type === 'html') {
      for (const match of node.value.matchAll(/\s(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) add(match[1] ?? match[2]!, line + node.value.slice(0, match.index).split('\n').length - 1);
    } else if (node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') {
      for (const attribute of node.attributes) {
        if (attribute.type === 'mdxJsxAttribute' && /^(href|src)$/.test(attribute.name) && typeof attribute.value === 'string') add(attribute.value, line);
      }
    }
  });
  return found;
}
