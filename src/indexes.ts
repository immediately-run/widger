// Writes the index files of a knowledge base with `index: generated` (SPEC.md R-WID-16, spec/TOOL_SPEC.md R-WID-28, [WID-9](../tickets/WID-9.md)).
import { applyEdits, comparePaths, pathFrom } from './files.ts';
import type { Change, Edit, FileInput } from './files.ts';
import { lineEnd } from './fields.ts';
import { resolve, retarget } from './links.ts';
import { contentOf, escapeText, visit } from './markdown.ts';
import { readRepository } from './repository.ts';
import type { KnowledgeBase, Page, Repository } from './repository.ts';
import type { Settings } from './settings.ts';

export interface IndexResult {
  /** The index files to write. Those that are right already are left out. */
  changes: readonly Change[];
  /** Index files to delete, because nothing else is left in their folders. */
  removed: readonly string[];
}

/** Bring the index files up to date in every knowledge base that has `index: generated`. */
export function generateIndexes(files: Iterable<FileInput>, settings?: Settings): IndexResult {
  const repository = readRepository(files, settings);
  const results = repository.bases.filter((base) => base.settings.index === 'generated').map((base) => staleIndexes(repository, base));
  return { changes: results.flatMap((result) => result.changes), removed: results.flatMap((result) => result.removed) };
}

/** What has to change in a knowledge base, whatever its settings say. */
export function staleIndexes(repository: Repository, base: KnowledgeBase): IndexResult {
  const [removed, kept] = indexesWithoutPages(repository, base);
  const folders = foldersOf(base, kept);
  const descriptions = folderDescriptions(base);
  const existing = new Map(base.markdown.map((file) => [file.path, file]));
  const changes = [...folders].flatMap(([folder, content]): Change[] => {
    const path = join(folder, 'index.md');
    // What it lists instead of pages, such as scripts, isn't ours to know.
    if (kept.includes(path)) return [];
    const old = existing.get(path);
    // A symbolic link, or a file that the settings exclude. Neither is ours to write.
    if (!old && repository.files.has(path)) return [];
    const isRoot = folder === base.path;
    const head = !isRoot ? '' : old ? old.text.slice(0, old.bodyStart) : '---\nokf_version: "0.3"\n---\n';
    const body = render(base, path, content, (target) => descriptions.get(target)?.(path) ?? '');
    const text = `${head}${head === '' ? '' : `${/\n$/.test(head) ? '' : '\n'}\n`}${body}`;
    const written = old && lineEnd(old) === '\r\n' ? text.replace(/\r?\n/g, '\r\n') : text;
    return written === old?.text ? [] : [{ path, text: written }];
  });
  return { changes: changes.sort((a, b) => comparePaths(a.path, b.path)), removed };
}

interface FolderContent {
  pages: Page[];
  folders: Set<string>;
}

/** The index files of folders without pages: first those with nothing else in the folder, then the others. */
function indexesWithoutPages(repository: Repository, base: KnowledgeBase): [string[], string[]] {
  const withPages = new Set(foldersOf(base, []).keys());
  const withFiles = new Set<string>();
  for (const path of repository.files.keys()) {
    if (/(^|\/)index\.md$/.test(path)) continue;
    for (let folder = folderOf(path); !withFiles.has(folder); folder = folderOf(folder)) withFiles.add(folder);
  }
  const indexes = base.markdown.map((file) => file.path).filter((path) => /(^|\/)index\.md$/.test(path) && !withPages.has(folderOf(path)));
  return [indexes.filter((path) => !withFiles.has(folderOf(path))), indexes.filter((path) => withFiles.has(folderOf(path)))];
}

/** Every folder to list: the knowledge base itself, those of its pages and other indexes, and all in between. */
function foldersOf(base: KnowledgeBase, indexes: readonly string[]): Map<string, FolderContent> {
  const found = new Map<string, FolderContent>([[base.path, { pages: [], folders: new Set() }]]);
  const contentOfFolder = (folder: string): FolderContent => {
    let content = found.get(folder);
    if (!content) {
      found.set(folder, (content = { pages: [], folders: new Set() }));
      contentOfFolder(folderOf(folder)).folders.add(folder);
    }
    return content;
  };
  for (const page of base.pages) contentOfFolder(folderOf(page.path)).pages.push(page);
  for (const path of indexes) contentOfFolder(folderOf(path));
  return found;
}

/** OKF's form: one list for each type of page, and one for the folders. */
function render(base: KnowledgeBase, path: string, { pages, folders }: FolderContent, describe: (folder: string) => string): string {
  const entry = (title: string, target: string, description: string): string =>
    `* [${escapeText(title)}](${retarget('page', path, base.path, target)})${description === '' ? '' : ` - ${description}`}`;
  const types = [...new Set(pages.map((page) => page.type.trim()))].sort(compareTitles);
  const sections = types.map((type) => {
    const entries = pages.filter((page) => page.type.trim() === type).map((page) => {
      const { title, description, status } = page.frontmatter;
      const name = typeof title === 'string' && title.trim() !== '' ? title.trim() : page.path.slice(page.path.lastIndexOf('/') + 1).replace(/\.mdx?$/, '');
      const notes = [...(typeof status === 'string' && status !== 'stable' ? [`(${escapeText(status)})`] : []), ...(typeof description === 'string' ? [escapeText(description).trim()] : [])];
      return { title: name, path: page.path, line: entry(name, page.path, notes.join(' ').trim()) };
    });
    return { heading: escapeText(type), entries };
  });
  if (folders.size > 0) {
    const entries = [...folders].map((folder) => {
      const name = pathFrom(folderOf(folder), folder);
      return { title: name, path: folder, line: entry(name, join(folder, 'index.md'), describe(folder)) };
    });
    sections.push({ heading: 'Subdirectories', entries });
  }
  return sections
    .map(({ heading, entries }) => `# ${heading}\n\n${entries.sort((a, b) => compareTitles(a.title, b.title) || comparePaths(a.path, b.path)).map(({ line }) => `${line}\n`).join('')}`)
    .join('\n');
}

/**
 * What people wrote about each folder. OKF has no other place for it than the entry in an index,
 * so it is kept from there. `move` corrects the link in that entry, so the text follows the folder.
 * Each value gives the text for the index at a path, where its own links may need another form.
 */
function folderDescriptions(base: KnowledgeBase): Map<string, (index: string) => string> {
  const found = new Map<string, (index: string) => string>();
  const indexes = base.markdown.filter((file) => /(^|\/)index\.md$/.test(file.path));
  for (const file of indexes) {
    visit(contentOf(file).tree, (node) => {
      const paragraph = node.type === 'listItem' ? node.children[0] : undefined;
      const link = paragraph?.type === 'paragraph' ? paragraph.children[0] : undefined;
      if (link?.type !== 'link') return;
      const target = resolve(link.url, file.path, base.path);
      if (target.kind !== 'path') return;
      const folder = target.path.replace(/(^|\/)index\.md$/, '');
      const [start, end] = [file.bodyStart + link.position!.end.offset!, file.bodyStart + paragraph!.position!.end.offset!];
      const describe = (index: string): string => {
        const edits = contentOf(file).links.filter((inner) => inner.start >= start && inner.end <= end).flatMap((inner): Edit[] => {
          const [is, would] = [resolve(inner.url, file.path, base.path), resolve(inner.url, index, base.path)];
          if (is.kind !== 'path' || (would.kind === 'path' && would.path === is.path)) return [];
          return [{ start: inner.start - start, end: inner.end - start, text: retarget(inner.url, index, base.path, is.path) }];
        });
        return applyEdits(file.text.slice(start, end), edits).replace(/^\s*[-–—:]*\s*/, '').replace(/\s+/g, ' ').trim();
      };
      // The entry in the folder above counts most.
      if (describe(file.path) !== '' && (!found.has(folder) || folderOf(file.path) === folderOf(folder))) found.set(folder, describe);
    });
  }
  for (const file of indexes) {
    const { description } = file.frontmatter;
    if (typeof description === 'string' && !found.has(folderOf(file.path))) found.set(folderOf(file.path), () => escapeText(description).trim());
  }
  return found;
}

const folderOf = (path: string): string => path.slice(0, Math.max(0, path.lastIndexOf('/')));

const join = (folder: string, name: string): string => (folder === '' ? name : `${folder}/${name}`);

/** The same on every computer, so no locale. Case counts only between titles that are otherwise the same. */
function compareTitles(a: string, b: string): number {
  return comparePaths(a.toLowerCase(), b.toLowerCase()) || comparePaths(a, b);
}
