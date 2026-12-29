// Reads the text of a page the way Grove does ([WID-5](../tickets/WID-5.md)).
import { remarkHeadingAnchors } from '@immediately-run/mdx-plugins';
import type { Nodes, Root } from 'mdast';
import { fromMarkdown } from 'mdast-util-from-markdown';
import type { Extension } from 'mdast-util-from-markdown';
import { gfmFromMarkdown } from 'mdast-util-gfm';
import { mdxExpressionFromMarkdown } from 'mdast-util-mdx-expression';
import { mdxJsxFromMarkdown } from 'mdast-util-mdx-jsx';
import { gfm } from 'micromark-extension-gfm';
import { mdxExpression } from 'micromark-extension-mdx-expression';
import { mdxJsx } from 'micromark-extension-mdx-jsx';
import { mdxMd } from 'micromark-extension-mdx-md';
import type { MarkdownFile } from './repository.ts';

/** A link, image or link definition in a page's text. */
export interface Link {
  /** The target as it is meant, with Markdown's escapes resolved. */
  url: string;
  /** Where the target is written in the file, without the `<` and `>` it may have. */
  start: number;
  end: number;
  line: number;
}

export interface MdxError {
  message: string;
  line: number;
}

export interface Content {
  tree: Root;
  links: readonly Link[];
  /** Set when a `.mdx` file isn't valid MDX. The rest was then read as plain Markdown. */
  mdxError?: MdxError;
}

const contents = new WeakMap<MarkdownFile, Content>();

/** The content of a file, read once. */
export function contentOf(file: MarkdownFile): Content {
  let content = contents.get(file);
  if (!content) contents.set(file, (content = read(file)));
  return content;
}

function read(file: MarkdownFile): Content {
  const body = file.text.slice(file.bodyStart);
  if (file.format === 'md') return { ...parse(file, body, false) };
  try {
    return { ...parse(file, body, true) };
  } catch (error) {
    const { reason, message, line, place } = error as { reason?: string; message: string; line?: number; place?: { start?: { line: number } } };
    const at = line ?? place?.start?.line ?? 1;
    return { ...parse(file, body, false), mdxError: { message: reason ?? message, line: at + linesBefore(file) } };
  }
}

/** The body as Markdown, or as MDX without anything that would run or understand code. Throws for invalid MDX. */
export function parseBody(body: string, mdx: boolean, own: Extension[] = []): Root {
  return fromMarkdown(body, {
    extensions: mdx ? [gfm(), mdxMd(), mdxJsx(), mdxExpression()] : [gfm()],
    mdastExtensions: mdx ? [gfmFromMarkdown(), mdxJsxFromMarkdown(), mdxExpressionFromMarkdown(), ...own] : [gfmFromMarkdown(), ...own],
  });
}

function parse(file: MarkdownFile, body: string, mdx: boolean): Pick<Content, 'tree' | 'links'> {
  // The tree says where a whole link is, but not where its target is. The parser's tokens do.
  const targets: { start: number; end: number; line: number }[] = [];
  const noteTarget: NonNullable<NonNullable<Extension['enter']>['resourceDestinationString']> = function (token) {
    targets.push({ start: token.start.offset, end: token.end.offset, line: token.start.line });
    this.buffer();
  };
  const tree = parseBody(body, mdx, [{ enter: { resourceDestinationString: noteTarget, definitionDestinationString: noteTarget } }]);

  const skippedLines = linesBefore(file);
  const links: Link[] = [];
  visit(tree, (node) => {
    if ((node.type !== 'link' && node.type !== 'image' && node.type !== 'definition') || !node.position) return;
    const [from, to] = [node.position.start.offset!, node.position.end.offset!];
    // A link's own target comes after its text, which can hold an image with a target.
    const own = targets.filter((target) => target.start >= from && target.end <= to).at(-1);
    if (!own || node.url === '') return;
    links.push({ url: node.url, start: own.start + file.bodyStart, end: own.end + file.bodyStart, line: own.line + skippedLines });
  });
  return { tree, links };
}

/** How many lines of the file come before its body. */
export function linesBefore(file: MarkdownFile): number {
  let lines = 0;
  for (let at = file.text.indexOf('\n'); at !== -1 && at < file.bodyStart; at = file.text.indexOf('\n', at + 1)) lines++;
  return lines;
}

export function visit(node: Nodes, fn: (node: Nodes) => void): void {
  fn(node);
  if ('children' in node) for (const child of node.children) visit(child, fn);
}

const sectionNames = new WeakMap<MarkdownFile, ReadonlySet<string>>();

/** Every name that a `#section` link to the file can use. */
export function sectionsOf(file: MarkdownFile): ReadonlySet<string> {
  const known = sectionNames.get(file);
  if (known) return known;
  const names = new Set<string>(['', 'top']);
  // A tree of its own, because the plugin that names the headings changes it.
  const tree = parseBody(file.text.slice(file.bodyStart), file.format === 'mdx' && !contentOf(file).mdxError);
  const timesUsed = new Map<string, number>();
  visit(tree, (node) => {
    if (node.type === 'heading') {
      const slug = githubSlug(plainText(node));
      const used = timesUsed.get(slug) ?? 0;
      timesUsed.set(slug, used + 1);
      names.add(used === 0 ? slug : `${slug}-${used}`);
    } else if (node.type === 'html') {
      for (const [, , name] of node.value.matchAll(/\s(?:id|name)=(["'])(.*?)\1/g)) names.add(name!);
    } else if (node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') {
      for (const attribute of node.attributes) {
        if (attribute.type === 'mdxJsxAttribute' && attribute.name === 'id' && typeof attribute.value === 'string') names.add(attribute.value);
      }
    }
  });
  // Grove's own IDs, such as `sec-8-9` for "8.9 Powerbox". Its plugin adds them to the headings.
  const nameHeadings = remarkHeadingAnchors({ sectionIds: file.frontmatter['sectionIds'] !== false }) as unknown as (tree: Root) => void;
  nameHeadings(tree);
  visit(tree, (node) => {
    const { id, 'data-slug': slug } = (node.data as { hProperties?: Record<string, unknown> } | undefined)?.hProperties ?? {};
    for (const name of [id, slug]) if (typeof name === 'string') names.add(name);
  });
  sectionNames.set(file, names);
  return names;
}

/** The ID that GitHub gives a heading. Grove's differs for repeated spaces and for letters outside ASCII. */
function githubSlug(text: string): string {
  return text.trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '').replaceAll(' ', '-');
}

function plainText(node: Nodes): string {
  if (node.type === 'text' || node.type === 'inlineCode') return node.value;
  return 'children' in node ? node.children.map(plainText).join('') : '';
}
