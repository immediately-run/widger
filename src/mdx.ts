// What MDX pages may hold, and the `PageLink` component (SPEC.md R-WID-11 and R-WID-13, [WID-6](../tickets/WID-6.md)).
import type { Root } from 'mdast';
import type { MdxJsxFlowElement, MdxJsxTextElement } from 'mdast-util-mdx-jsx';
import { sameId } from './ids.ts';
import type { PageId } from './ids.ts';
import { resolve } from './links.ts';
import type { Target } from './links.ts';
import { contentOf, linesBefore, parseBody, visit } from './markdown.ts';
import type { Link, MdxError } from './markdown.ts';
import type { KnowledgeBase, MarkdownFile } from './repository.ts';

export type Tag = MdxJsxFlowElement | MdxJsxTextElement;

/** Everything in a file that breaks R-WID-13. For a `.md` file: everything that would, as `.mdx`. */
export function mdxProblems(file: MarkdownFile): readonly MdxError[] {
  let known = problemsOf.get(file);
  if (!known) problemsOf.set(file, (known = findProblems(file)));
  return known;
}

const problemsOf = new WeakMap<MarkdownFile, readonly MdxError[]>();

function findProblems(file: MarkdownFile): MdxError[] {
  const before = linesBefore(file);
  let tree: Root;
  try {
    tree = parseBody(file.text.slice(file.bodyStart), true);
  } catch (error) {
    return [readMdxError(error, before)];
  }
  const problems: MdxError[] = [];
  const add = (node: { position?: { start: { line: number } } | undefined }, message: string): number => problems.push({ message, line: (node.position?.start.line ?? 1) + before });
  for (const node of tree.children) {
    // MDX reads these as code at the start of a line only, in a paragraph of their own.
    const first = node.type === 'paragraph' && node.position?.start.column === 1 ? node.children[0] : undefined;
    const word = first?.type === 'text' ? /^(import|export) /.exec(first.value)?.[1] : undefined;
    if (word) add(node, `starts with "${word}", which MDX reads as code`);
  }
  visit(tree, (node) => {
    if (node.type === 'mdxFlowExpression' || node.type === 'mdxTextExpression') add(node, `has the expression {${shorten(node.value)}}`);
    if (node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') {
      for (const attribute of node.attributes) {
        if (attribute.type === 'mdxJsxExpressionAttribute') add(node, `has the expression {${shorten(attribute.value)}} in <${node.name}>`);
        else if (typeof attribute.value === 'object' && attribute.value) add(node, `has the expression {${shorten(attribute.value.value)}} for ${attribute.name} in <${node.name}>`);
      }
    }
  });
  return problems;
}

/** The parser's error. Its tips are left out, because some of them suggest what R-WID-13 forbids. */
export function readMdxError(error: unknown, linesBeforeBody: number): MdxError {
  const { reason, message, line, place } = error as { reason?: string; message: string; line?: number; place?: { start?: { line: number } } };
  return { message: `can't be read as MDX: ${(reason ?? message).replace(/ \(note: .*\)$/s, '')}`, line: (line ?? place?.start?.line ?? 1) + linesBeforeBody };
}

const shorten = (code: string): string => (code.length > 40 ? `${code.slice(0, 40)}…` : code).replace(/\s+/g, ' ');

/** The component tags in a file, without HTML's own, which start with a small letter. */
export function tagsOf(file: MarkdownFile): { tag: Tag; line: number }[] {
  const { tree, mdxError } = contentOf(file);
  if (file.format !== 'mdx' || mdxError) return [];
  const before = linesBefore(file);
  const tags: { tag: Tag; line: number }[] = [];
  visit(tree, (node) => {
    if ((node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') && /^[^a-z]/.test(node.name ?? '')) {
      tags.push({ tag: node, line: (node.position?.start.line ?? 1) + before });
    }
  });
  return tags;
}

export interface PageLink {
  id: string;
  /** Where its Markdown link leads. */
  target: Target;
  link: Link;
  tag: Tag;
  line: number;
}

/** The file's `PageLink`s that have the form of R-WID-11, and what is wrong with the others. */
export function pageLinksOf(file: MarkdownFile, base: KnowledgeBase): { valid: PageLink[]; invalid: MdxError[] } {
  const valid: PageLink[] = [];
  const invalid: MdxError[] = [];
  for (const { tag, line } of tagsOf(file)) {
    if (tag.name !== 'PageLink') continue;
    const [id, ...others] = tag.attributes;
    if (others.length > 0 || id?.type !== 'mdxJsxAttribute' || id.name !== 'id' || typeof id.value !== 'string') {
      invalid.push({ message: 'Give PageLink one attribute, id="…", with the ID of a page', line });
      continue;
    }
    // Written on lines of its own, the link is in a paragraph.
    const inside = tag.children.flatMap((child) => (child.type === 'paragraph' ? child.children : [child])).filter((child) => !(child.type === 'text' && child.value.trim() === ''));
    const [only] = inside;
    const range = only?.type === 'link' && inside.length === 1 ? only.position : undefined;
    const link = range && contentOf(file).links.findLast((candidate) => candidate.start >= range.start.offset! + file.bodyStart && candidate.end <= range.end.offset! + file.bodyStart);
    if (link) valid.push({ id: id.value, target: resolve(link.url, file.path, base.path), link, tag, line });
    else invalid.push({ message: `Put exactly one Markdown link in PageLink, such as <PageLink id="${id.value}">[Title](page.md)</PageLink>`, line });
  }
  return { valid, invalid };
}

/** The page that an ID names, in one knowledge base. Undefined when there is none, or several. */
export function pageWithId(ids: ReadonlyMap<string, readonly PageId[]>, base: KnowledgeBase, id: string): string | undefined {
  const found = (ids.get(sameId(id)) ?? []).filter(({ path }) => base.pages.some((page) => page.path === path));
  return found.length === 1 ? found[0]!.path : undefined;
}
